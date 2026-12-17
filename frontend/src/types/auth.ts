export type ThemePreference = 'light' | 'dark';

export interface UserProfile {
  id: string;
  full_name: string;
  username: string;
  leetcode_username: string | null;
  leetcode_verified: boolean;
  theme_preference: ThemePreference;
  created_at: string;
  updated_at: string;
}

export type AppMode = 'c' | 'python' | 'leetcode';

export type AppRoute =
  | 'landing'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'workspace'
  | 'settings';
