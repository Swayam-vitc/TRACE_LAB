import { supabase } from './client';
import type { ThemePreference, UserProfile } from '../../types/auth';

export interface UpsertProfileInput {
  id: string;
  full_name: string;
  username: string;
  leetcode_username?: string | null;
  leetcode_verified?: boolean;
  theme_preference?: ThemePreference;
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data as UserProfile | null;
}

export async function upsertUserProfile(input: UpsertProfileInput): Promise<UserProfile> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const payload = {
    id: input.id,
    full_name: input.full_name.trim(),
    username: input.username.trim(),
    leetcode_username: input.leetcode_username?.trim() || null,
    leetcode_verified: Boolean(input.leetcode_verified),
    theme_preference: input.theme_preference ?? 'dark',
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as UserProfile;
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<Pick<UserProfile, 'full_name' | 'username' | 'leetcode_username' | 'leetcode_verified' | 'theme_preference'>>
): Promise<UserProfile> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data as UserProfile;
}
