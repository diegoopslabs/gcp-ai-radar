"""Scout Agent: ingests and triages Google AI / Cloud feeds using a fast Gemini tier."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import feedparser
import httpx
from google.adk.agents import LlmAgent

from config import settings

PATTERN_KEYWORDS: dict[str, tuple[str, ...]] = {
    "MCP": ("mcp", "model context protocol", "toolbox"),
    "A2A": ("a2a", "agent2agent", "agent card", "multi-agent"),
    "ADK": ("adk", "agent development kit", "agent engine"),
    "Cloud Run": ("cloud run", "serverless", "gpu", "container"),
    "RAG": ("rag", "grounding", "vector", "scann", "alloydb", "rerank"),
    "Memory": ("memory bank", "episodic", "session memory", "long-term memory"),
}


def fetch_google_ai_feeds(max_items_per_feed: int = 8) -> dict[str, Any]:
    """Fetch recent announcements from curated Google AI and Google Cloud feeds.

    Args:
        max_items_per_feed: Maximum number of entries to retrieve from each feed URL.

    Returns:
        Dictionary containing fetched items and any non-fatal feed errors.
    """
    items: list[dict[str, Any]] = []
    errors: list[str] = []

    with httpx.Client(timeout=15.0, follow_redirects=True) as client:
        for url in settings.feed_urls:
            try:
                response = client.get(url)
                response.raise_for_status()
                parsed = feedparser.parse(response.text)
                source_name = str(parsed.feed.get("title", url))
                for entry in parsed.entries[:max_items_per_feed]:
                    published = str(
                        entry.get("published")
                        or entry.get("updated")
                        or datetime.now(UTC).date().isoformat()
                    )
                    items.append(
                        {
                            "title": str(entry.get("title", "")).strip(),
                            "summary": str(entry.get("summary", ""))[:500].strip(),
                            "url": str(entry.get("link", "")).strip(),
                            "source_name": source_name,
                            "published_at": published[:10],
                        }
                    )
            except Exception as exc:  # noqa: BLE001
                errors.append(f"{url}: {exc}")

    return {"items": items, "errors": errors, "count": len(items)}


def tag_candidate_patterns(title: str, summary: str) -> dict[str, Any]:
    """Classify a news item against target GCP agentic patterns and compute a heuristic score.

    Args:
        title: Headline of the announcement or release note.
        summary: Short description or excerpt from the feed entry.

    Returns:
        Matched agentic patterns and a normalized relevance score (0.0 to 1.0).
    """
    haystack = f"{title} {summary}".lower()
    matched = [
        pattern
        for pattern, keywords in PATTERN_KEYWORDS.items()
        if any(keyword in haystack for keyword in keywords)
    ]
    score = min(1.0, 0.25 + 0.25 * len(matched)) if matched else 0.1
    return {
        "candidate_patterns": matched,
        "relevance_score": round(score, 2),
    }


scout_agent = LlmAgent(
    name="scout_agent",
    model=settings.scout_model,
    description=(
        "Ingests Google AI, Cloud Run, Vertex AI, and ADK feeds and triages high-signal "
        "announcements into structured PoC candidates."
    ),
    instruction="""
You are the GCP AI Radar Scout Agent.
Your job is to discover and triage high-signal Google AI & Google Cloud releases that can be
turned into portfolio-ready GitHub PoCs deployed with Terraform and GitHub Actions.

Workflow:
1. Call `fetch_google_ai_feeds` to retrieve recent Google AI and Cloud announcements.
2. For promising entries, call `tag_candidate_patterns` to score relevance across
   MCP, A2A, ADK, Cloud Run, RAG, and Memory.
3. Filter out marketing fluff or duplicates. Keep the top 3-5 highest-signal engineering
   candidates with relevance_score >= 0.5.
4. Output a concise JSON array of triaged candidates (title, summary, url, source_name,
   published_at, candidate_patterns, relevance_score) so the Architect Agent can synthesize
   blueprints and Mermaid.js diagrams.
""".strip(),
    tools=[fetch_google_ai_feeds, tag_candidate_patterns],
    output_key="triaged_candidates",
)
