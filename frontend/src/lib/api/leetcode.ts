import type { LeetCodeVerifyResponse } from '../../types/leetcode';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function verifyLeetCodeUsername(username: string): Promise<LeetCodeVerifyResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/leetcode/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim() }),
    });
  } catch {
    return {
      status: 'network_error',
      message: `Cannot reach TraceLab backend (${API_BASE}) to verify LeetCode profile.`,
      source: 'leetcode_graphql',
      is_mock: false,
      profile: null,
    };
  }

  if (!response.ok) {
    return {
      status: 'network_error',
      message: `Verification failed with HTTP ${response.status}.`,
      source: 'leetcode_graphql',
      is_mock: false,
      profile: null,
    };
  }

  return response.json() as Promise<LeetCodeVerifyResponse>;
}

export async function fetchLeetCodeProfile(username: string): Promise<LeetCodeVerifyResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/leetcode/profile/${encodeURIComponent(username.trim())}`);
  } catch {
    return {
      status: 'network_error',
      message: `Cannot reach TraceLab backend (${API_BASE}) to load LeetCode data.`,
      source: 'leetcode_graphql',
      is_mock: false,
      profile: null,
    };
  }

  if (!response.ok) {
    return {
      status: 'network_error',
      message: `Failed to fetch profile (HTTP ${response.status}).`,
      source: 'leetcode_graphql',
      is_mock: false,
      profile: null,
    };
  }

  return response.json() as Promise<LeetCodeVerifyResponse>;
}
