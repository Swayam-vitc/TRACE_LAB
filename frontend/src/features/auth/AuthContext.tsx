import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../../lib/supabase/client';
import { fetchUserProfile, updateUserProfile, upsertUserProfile } from '../../lib/supabase/profiles';
import type { ThemePreference, UserProfile } from '../../types/auth';
import { useTheme } from '../../app/ThemeContext';

export interface SignUpPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  leetcodeUsername?: string | null;
  leetcodeVerified?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  saveProfile: (
    updates: Partial<Pick<UserProfile, 'full_name' | 'username' | 'leetcode_username' | 'leetcode_verified' | 'theme_preference'>>
  ) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadProfile = useCallback(
    async (authUser: User | null) => {
      if (!authUser || !supabase) {
        setProfile(null);
        return;
      }
      try {
        let p = await fetchUserProfile(authUser.id);
        if (!p) {
          const meta = authUser.user_metadata ?? {};
          const fallbackUsername =
            (typeof meta.username === 'string' && meta.username.trim()) ||
            `user_${authUser.id.slice(0, 8)}`;
          p = await upsertUserProfile({
            id: authUser.id,
            full_name: typeof meta.full_name === 'string' ? meta.full_name : '',
            username: fallbackUsername,
            leetcode_username: typeof meta.leetcode_username === 'string' ? meta.leetcode_username : null,
            leetcode_verified: Boolean(meta.leetcode_verified),
            theme_preference:
              meta.theme_preference === 'light' || meta.theme_preference === 'dark'
                ? meta.theme_preference
                : theme,
          });
        }
        setProfile(p);
        if (p?.theme_preference === 'light' || p?.theme_preference === 'dark') {
          setTheme(p.theme_preference);
        }
      } catch {
        // Profile table may not be migrated yet; keep auth session usable
        setProfile(null);
      }
    },
    [setTheme, theme]
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadProfile(data.session?.user ?? null);
      if (mounted) setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        void loadProfile(nextSession.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
  }, []);

  const signUp = useCallback(
    async (payload: SignUpPayload) => {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.auth.signUp({
        email: payload.email.trim(),
        password: payload.password,
        options: {
          data: {
            full_name: payload.fullName.trim(),
            username: payload.username.trim(),
            leetcode_username: payload.leetcodeUsername?.trim() || null,
            leetcode_verified: Boolean(payload.leetcodeVerified),
            theme_preference: theme,
          },
        },
      });

      if (error) throw new Error(error.message);

      if (data.session && data.user) {
        try {
          const p = await upsertUserProfile({
            id: data.user.id,
            full_name: payload.fullName.trim(),
            username: payload.username.trim(),
            leetcode_username: payload.leetcodeUsername?.trim() || null,
            leetcode_verified: Boolean(payload.leetcodeVerified),
            theme_preference: theme,
          });
          setProfile(p);
        } catch {
          // Trigger may have already created it or migration isn't applied yet
        }
        return { needsEmailConfirmation: false };
      }

      return { needsEmailConfirmation: true };
    },
    [theme]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    setProfile(null);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/?route=login`,
    });
    if (error) throw new Error(error.message);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfile(user);
  }, [loadProfile, user]);

  const saveProfile = useCallback(
    async (
      updates: Partial<
        Pick<UserProfile, 'full_name' | 'username' | 'leetcode_username' | 'leetcode_verified' | 'theme_preference'>
      >
    ) => {
      if (!user) throw new Error('You must be signed in to update your profile.');
      const updated = await updateUserProfile(user.id, updates);
      setProfile(updated);
      if (updates.theme_preference) {
        setTheme(updates.theme_preference as ThemePreference);
      }
      return updated;
    },
    [user, setTheme]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        configured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        sendPasswordReset,
        refreshProfile,
        saveProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
