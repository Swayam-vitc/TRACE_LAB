export type LeetCodeVerifyStatus =
  | 'idle'
  | 'checking'
  | 'verified'
  | 'not_found'
  | 'invalid_username'
  | 'rate_limited'
  | 'network_error';

export interface DifficultyCount {
  difficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  count: number;
  submissions: number;
}

export interface LeetCodeBadge {
  id: string;
  display_name: string;
  icon: string | null;
  creation_date: string | null;
}

export interface LeetCodeSubmission {
  id: string;
  title: string;
  title_slug: string;
  timestamp: string;
}

export interface LeetCodeTopicStat {
  tag_name: string;
  problems_solved: number;
}

export interface LeetCodeProfileData {
  username: string;
  real_name: string | null;
  avatar_url: string | null;
  ranking: number | null;
  reputation: number | null;
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  difficulty_breakdown: DifficultyCount[];
  submission_calendar: Record<string, number>;
  recent_submissions: LeetCodeSubmission[];
  badges: LeetCodeBadge[];
  topic_stats: LeetCodeTopicStat[];
  data_availability: Record<string, boolean>;
}

export interface LeetCodeVerifyResponse {
  status: Exclude<LeetCodeVerifyStatus, 'idle' | 'checking'>;
  message: string;
  source: 'leetcode_graphql' | 'mock_development_fixture';
  is_mock: boolean;
  profile: LeetCodeProfileData | null;
}
