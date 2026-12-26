"""Shared Pydantic schemas for Scout triage items and Firestore Radar cards."""

from typing import Literal

from pydantic import BaseModel, Field

AgenticPattern = Literal["MCP", "A2A", "ADK", "Cloud Run", "RAG", "Memory"]
PocStatus = Literal["Ready", "New", "In Progress"]
FeasibilityLevel = Literal["High", "Medium", "Experimental"]


class FeedItem(BaseModel):
    """Normalized entry ingested from Google AI / Cloud feeds."""

    title: str
    summary: str
    url: str
    source_name: str
    published_at: str
    relevance_score: float = Field(ge=0.0, le=1.0)
    candidate_patterns: list[AgenticPattern] = Field(default_factory=list)


class PocSpec(BaseModel):
    """Metadata used by the portal to scaffold a GitHub PoC repository."""

    templateRepo: str
    defaultRepoName: str
    gcpServices: list[str]
    estimatedDeployMinutes: int = Field(ge=1, le=120)
    workflowFile: str = "deploy-poc.yml"
    terraformModule: str


class RadarCardDocument(BaseModel):
    """Firestore document schema consumed directly by the Next.js portal."""

    id: str
    title: str
    summary: str
    architectNotes: str
    primaryPattern: AgenticPattern
    patterns: list[AgenticPattern]
    status: PocStatus = "New"
    feasibility: FeasibilityLevel
    estimatedDeployTime: str
    publishedAt: str
    sourceName: str
    sourceUrl: str
    geminiTier: Literal["Flash", "Pro"] = "Pro"
    mermaidDiagram: str
    pocSpec: PocSpec
