"""Architect Agent: synthesizes triaged items into patterns, Mermaid diagrams, and Firestore cards."""

from __future__ import annotations

import json
from typing import Any

from google.adk.agents import LlmAgent
from google.cloud import firestore

from config import settings
from models import RadarCardDocument

SUPPORTED_MERMAID_HEADERS = (
    "flowchart ",
    "graph ",
    "sequenceDiagram",
    "stateDiagram",
    "classDiagram",
    "erDiagram",
)


def validate_mermaid_diagram(diagram: str) -> dict[str, Any]:
    """Validate that a generated Mermaid.js diagram starts with a supported directive.

    Args:
        diagram: Raw Mermaid.js diagram source (without markdown fences).

    Returns:
        Validation status and cleaned diagram source.
    """
    cleaned = diagram.strip().removeprefix("```mermaid").removeprefix("```").removesuffix("```").strip()
    is_valid = any(cleaned.startswith(header) for header in SUPPORTED_MERMAID_HEADERS)
    return {
        "valid": is_valid,
        "cleaned_diagram": cleaned,
        "reason": "OK" if is_valid else "Diagram must start with a supported Mermaid directive.",
    }


def save_radar_card(card_json: str) -> dict[str, Any]:
    """Validate and persist a curated RadarCardDocument to Firestore.

    Respects DRY_RUN=true so local runs validate schemas without mutating production Firestore.

    Args:
        card_json: JSON string matching the RadarCardDocument schema.

    Returns:
        Persistence result including document ID and mode.
    """
    payload = json.loads(card_json)
    card = RadarCardDocument.model_validate(payload)

    if settings.dry_run:
        return {
            "saved": False,
            "mode": "dry-run",
            "id": card.id,
            "message": f"Validated RadarCard '{card.id}' (DRY_RUN=true; Firestore write skipped).",
        }

    client = firestore.Client(project=settings.google_cloud_project)
    doc_ref = client.collection(settings.firestore_collection).document(card.id)
    doc_ref.set(card.model_dump(mode="json"), merge=True)

    return {
        "saved": True,
        "mode": "live",
        "id": card.id,
        "collection": settings.firestore_collection,
    }


architect_agent = LlmAgent(
    name="architect_agent",
    model=settings.architect_model,
    description=(
        "Synthesizes triaged Google AI news into agentic architecture blueprints, "
        "validated Mermaid.js diagrams, and Firestore PoC cards."
    ),
    instruction="""
You are the GCP AI Radar Architect Agent.
You receive triaged Google AI / Cloud candidates in session state under `{triaged_candidates}`.

For each high-signal candidate:
1. Map it to the most relevant agentic patterns: MCP, A2A, ADK, Memory, Cloud Run, or RAG.
2. Design a clean, production-grade GCP reference architecture (zero static JSON keys; prefer
   Cloud Run, Workload Identity Federation, Secret Manager, Firestore, Vertex AI).
3. Author a crisp Mermaid.js diagram (`flowchart LR`, `flowchart TD`, or `sequenceDiagram`)
   using quoted node labels when parentheses or special characters are present.
4. Call `validate_mermaid_diagram` on every diagram before finalizing it.
5. Estimate PoC feasibility (`High`, `Medium`, `Experimental`), realistic deploy time
   (e.g., `8 min`), templateRepo under `diegoopslabs/*`, and Terraform module path.
6. Persist each finished card by calling `save_radar_card` with a strict JSON string matching
   RadarCardDocument.
""".strip(),
    tools=[validate_mermaid_diagram, save_radar_card],
    output_key="published_cards",
)
