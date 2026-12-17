"""
LeetCode public profile retrieval adapter.

Retrieves ONLY public profile data via LeetCode's public GraphQL endpoint.
Never requests, accepts, or stores LeetCode passwords or session cookies.

External-data limitations:
- LeetCode's public GraphQL endpoint is unofficial and may rate-limit (HTTP 429),
  block requests via bot protection (HTTP 403), or omit fields for private profiles.
- Code execution and solution visualization for LeetCode are intentionally out of scope.
- When TRACELAB_LEETCODE_MOCK=true is set in the backend environment, a clearly
  marked development fixture adapter is used for offline testing; otherwise live
  queries are performed and errors are reported honestly.
"""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

USERNAME_RE = re.compile(r"^[a-zA-Z0-9_-]{1,30}$")
LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql"


class DifficultyCount(BaseModel):
    difficulty: Literal["All", "Easy", "Medium", "Hard"]
    count: int = 0
    submissions: int = 0


class LeetCodeBadge(BaseModel):
    id: str
    display_name: str
    icon: Optional[str] = None
    creation_date: Optional[str] = None


class LeetCodeSubmission(BaseModel):
    id: str
    title: str
    title_slug: str
    timestamp: str


class LeetCodeTopicStat(BaseModel):
    tag_name: str
    problems_solved: int


class LeetCodeProfileData(BaseModel):
    username: str
    real_name: Optional[str] = None
    avatar_url: Optional[str] = None
    ranking: Optional[int] = None
    reputation: Optional[int] = None
    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    difficulty_breakdown: List[DifficultyCount] = Field(default_factory=list)
    submission_calendar: Dict[str, int] = Field(default_factory=dict)
    recent_submissions: List[LeetCodeSubmission] = Field(default_factory=list)
    badges: List[LeetCodeBadge] = Field(default_factory=list)
    topic_stats: List[LeetCodeTopicStat] = Field(default_factory=list)
    data_availability: Dict[str, bool] = Field(default_factory=dict)


class LeetCodeVerifyResponse(BaseModel):
    status: Literal[
        "verified",
        "not_found",
        "invalid_username",
        "rate_limited",
        "network_error",
    ]
    message: str
    source: Literal["leetcode_graphql", "mock_development_fixture"] = "leetcode_graphql"
    is_mock: bool = False
    profile: Optional[LeetCodeProfileData] = None


class LeetCodeAdapter(ABC):
    """Abstract adapter so the data source can be swapped without UI changes."""

    @abstractmethod
    def fetch_profile(self, username: str) -> LeetCodeVerifyResponse:
        raise NotImplementedError


class LiveLeetCodeAdapter(LeetCodeAdapter):
    """Fetches public profile data from LeetCode's public GraphQL endpoint."""

    PROFILE_QUERY = """
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        profile {
          realName
          userAvatar
          ranking
          reputation
        }
        submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
            submissions
          }
        }
        badges {
          id
          displayName
          icon
          creationDate
        }
        userCalendar {
          submissionCalendar
        }
        tagProblemCounts {
          fundamental {
            tagName
            problemsSolved
          }
          intermediate {
            tagName
            problemsSolved
          }
          advanced {
            tagName
            problemsSolved
          }
        }
      }
      recentAcSubmissionList(username: $username, limit: 10) {
        id
        title
        titleSlug
        timestamp
      }
    }
    """

    def fetch_profile(self, username: str) -> LeetCodeVerifyResponse:
        payload = json.dumps({
            "query": self.PROFILE_QUERY,
            "variables": {"username": username},
        }).encode("utf-8")

        req = urllib.request.Request(
            LEETCODE_GRAPHQL_URL,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Referer": f"https://leetcode.com/u/{username}/",
                "User-Agent": "TraceLab-Educational-Client/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                raw = resp.read().decode("utf-8")
                body = json.loads(raw)
        except urllib.error.HTTPError as exc:
            if exc.code == 429:
                return LeetCodeVerifyResponse(
                    status="rate_limited",
                    message="LeetCode rate limit reached. Please wait a moment and retry.",
                )
            return LeetCodeVerifyResponse(
                status="network_error",
                message=f"LeetCode returned HTTP {exc.code}. Public profile data could not be retrieved right now.",
            )
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            return LeetCodeVerifyResponse(
                status="network_error",
                message=f"Unable to reach LeetCode ({exc}). Check your network connection and retry.",
            )
        except json.JSONDecodeError:
            return LeetCodeVerifyResponse(
                status="network_error",
                message="Received an invalid response from LeetCode.",
            )

        data = body.get("data") or {}
        matched = data.get("matchedUser")
        if not matched:
            return LeetCodeVerifyResponse(
                status="not_found",
                message=f"No public LeetCode profile found for '{username}'.",
            )

        profile_meta = matched.get("profile") or {}
        stats_raw = (matched.get("submitStatsGlobal") or {}).get("acSubmissionNum") or []

        counts: Dict[str, int] = {"All": 0, "Easy": 0, "Medium": 0, "Hard": 0}
        breakdown: List[DifficultyCount] = []
        for item in stats_raw:
            diff = item.get("difficulty")
            if diff in counts:
                c = int(item.get("count") or 0)
                s = int(item.get("submissions") or 0)
                counts[diff] = c
                breakdown.append(DifficultyCount(difficulty=diff, count=c, submissions=s))

        calendar: Dict[str, int] = {}
        calendar_available = False
        cal_raw = (matched.get("userCalendar") or {}).get("submissionCalendar")
        if cal_raw:
            try:
                parsed_cal = json.loads(cal_raw)
                if isinstance(parsed_cal, dict):
                    calendar = {str(k): int(v) for k, v in parsed_cal.items()}
                    calendar_available = True
            except (json.JSONDecodeError, ValueError, TypeError):
                calendar_available = False

        badges: List[LeetCodeBadge] = []
        for b in matched.get("badges") or []:
            icon = b.get("icon") or ""
            if icon and icon.startswith("/"):
                icon = f"https://leetcode.com{icon}"
            badges.append(LeetCodeBadge(
                id=str(b.get("id") or b.get("displayName") or ""),
                display_name=b.get("displayName") or "Achievement",
                icon=icon or None,
                creation_date=b.get("creationDate"),
            ))

        recent: List[LeetCodeSubmission] = []
        for sub in data.get("recentAcSubmissionList") or []:
            recent.append(LeetCodeSubmission(
                id=str(sub.get("id") or ""),
                title=sub.get("title") or "Untitled",
                title_slug=sub.get("titleSlug") or "",
                timestamp=str(sub.get("timestamp") or ""),
            ))

        topic_stats: List[LeetCodeTopicStat] = []
        tag_counts = matched.get("tagProblemCounts") or {}
        seen_tags: Dict[str, int] = {}
        for bucket in ("fundamental", "intermediate", "advanced"):
            for tag in tag_counts.get(bucket) or []:
                name = tag.get("tagName")
                solved = int(tag.get("problemsSolved") or 0)
                if name and solved > 0:
                    seen_tags[name] = max(seen_tags.get(name, 0), solved)
        topic_stats = [
            LeetCodeTopicStat(tag_name=k, problems_solved=v)
            for k, v in sorted(seen_tags.items(), key=lambda x: x[1], reverse=True)[:12]
        ]

        return LeetCodeVerifyResponse(
            status="verified",
            message=f"Verified public LeetCode profile for {matched.get('username') or username}.",
            source="leetcode_graphql",
            is_mock=False,
            profile=LeetCodeProfileData(
                username=matched.get("username") or username,
                real_name=profile_meta.get("realName") or None,
                avatar_url=profile_meta.get("userAvatar") or None,
                ranking=profile_meta.get("ranking"),
                reputation=profile_meta.get("reputation"),
                total_solved=counts["All"],
                easy_solved=counts["Easy"],
                medium_solved=counts["Medium"],
                hard_solved=counts["Hard"],
                difficulty_breakdown=breakdown,
                submission_calendar=calendar,
                recent_submissions=recent,
                badges=badges,
                topic_stats=topic_stats,
                data_availability={
                    "stats": len(breakdown) > 0,
                    "calendar": calendar_available,
                    "recent_submissions": len(recent) > 0,
                    "badges": True,
                    "topics": len(topic_stats) > 0,
                },
            ),
        )


class MockDevelopmentLeetCodeAdapter(LeetCodeAdapter):
    """
    Explicitly marked development fixture adapter.
    Used ONLY when TRACELAB_LEETCODE_MOCK=true is configured.
    """

    def fetch_profile(self, username: str) -> LeetCodeVerifyResponse:
        if username.lower() in {"notfound", "unknown", "missing"}:
            return LeetCodeVerifyResponse(
                status="not_found",
                message=f"[Dev Fixture] No public LeetCode profile found for '{username}'.",
                source="mock_development_fixture",
                is_mock=True,
            )

        return LeetCodeVerifyResponse(
            status="verified",
            message=f"[Dev Fixture] Verified sample profile for '{username}'.",
            source="mock_development_fixture",
            is_mock=True,
            profile=LeetCodeProfileData(
                username=username,
                real_name=f"{username} (Dev Fixture)",
                avatar_url=None,
                ranking=142850,
                reputation=12,
                total_solved=48,
                easy_solved=26,
                medium_solved=18,
                hard_solved=4,
                difficulty_breakdown=[
                    DifficultyCount(difficulty="All", count=48, submissions=94),
                    DifficultyCount(difficulty="Easy", count=26, submissions=41),
                    DifficultyCount(difficulty="Medium", count=18, submissions=40),
                    DifficultyCount(difficulty="Hard", count=4, submissions=13),
                ],
                submission_calendar={},
                recent_submissions=[],
                badges=[],
                topic_stats=[
                    LeetCodeTopicStat(tag_name="Array", problems_solved=22),
                    LeetCodeTopicStat(tag_name="Hash Table", problems_solved=14),
                    LeetCodeTopicStat(tag_name="Two Pointers", problems_solved=11),
                    LeetCodeTopicStat(tag_name="Binary Search", problems_solved=7),
                ],
                data_availability={
                    "stats": True,
                    "calendar": False,
                    "recent_submissions": False,
                    "badges": False,
                    "topics": True,
                },
            ),
        )


def get_leetcode_adapter() -> LeetCodeAdapter:
    if os.environ.get("TRACELAB_LEETCODE_MOCK", "").lower() == "true":
        return MockDevelopmentLeetCodeAdapter()
    return LiveLeetCodeAdapter()


def verify_leetcode_username(username: str) -> LeetCodeVerifyResponse:
    cleaned = username.strip()
    if not cleaned or not USERNAME_RE.match(cleaned):
        return LeetCodeVerifyResponse(
            status="invalid_username",
            message="LeetCode usernames must be 1–30 characters using only letters, numbers, hyphens, or underscores.",
        )
    adapter = get_leetcode_adapter()
    return adapter.fetch_profile(cleaned)
