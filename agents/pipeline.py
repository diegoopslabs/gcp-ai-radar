"""ADK SequentialAgent pipeline and Cloud Run Pub/Sub HTTP entrypoint."""

from __future__ import annotations

import base64
import json
import uuid
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from google.adk.agents import SequentialAgent
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

from architect_agent import architect_agent
from config import settings
from scout_agent import scout_agent

APP_NAME = "gcp_ai_radar"

root_agent = SequentialAgent(
    name="gcp_ai_radar_pipeline",
    description=(
        "End-to-end GCP AI Radar curation pipeline: Scout triages Google AI/Cloud feeds "
        "on Gemini Flash, then Architect synthesizes blueprints and Mermaid diagrams on Gemini Pro."
    ),
    sub_agents=[scout_agent, architect_agent],
)

app = FastAPI(
    title="GCP AI Radar Agent Worker",
    version="0.1.0",
)


async def run_curation_cycle(trigger_source: str = "manual") -> dict[str, Any]:
    """Execute one full Scout -> Architect ADK curation run."""
    session_service = InMemorySessionService()
    session_id = f"run-{uuid.uuid4().hex[:10]}"
    user_id = "scheduler-bot"

    await session_service.create_session(
        app_name=APP_NAME,
        user_id=user_id,
        session_id=session_id,
    )

    runner = Runner(
        agent=root_agent,
        app_name=APP_NAME,
        session_service=session_service,
    )

    prompt = types.Content(
        role="user",
        parts=[
            types.Part(
                text=(
                    f"Run a GCP AI Radar curation cycle triggered by '{trigger_source}'. "
                    "Fetch recent Google AI/Cloud announcements, triage top PoC candidates, "
                    "generate validated Mermaid.js architecture diagrams, and save the cards."
                )
            )
        ],
    )

    events_summary: list[str] = []
    async for event in runner.run_async(
        user_id=user_id,
        session_id=session_id,
        new_message=prompt,
    ):
        if event.is_final_response() and event.content and event.content.parts:
            text_parts = [p.text for p in event.content.parts if p.text]
            if text_parts:
                events_summary.append("\n".join(text_parts))

    return {
        "session_id": session_id,
        "trigger_source": trigger_source,
        "dry_run": settings.dry_run,
        "responses": events_summary,
    }


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    """Cloud Run liveness/readiness probe."""
    return {
        "status": "ok",
        "scout_model": settings.scout_model,
        "architect_model": settings.architect_model,
    }


@app.post("/pubsub/trigger")
async def handle_pubsub_push(request: Request) -> dict[str, Any]:
    """Receive Cloud Scheduler -> Pub/Sub push notifications to run the ADK pipeline."""
    body = await request.json()
    message = body.get("message")
    if not isinstance(message, dict):
        raise HTTPException(status_code=400, detail="Invalid Pub/Sub push envelope.")

    decoded_payload: dict[str, Any] = {}
    raw_data = message.get("data")
    if isinstance(raw_data, str) and raw_data:
        try:
            decoded_payload = json.loads(base64.b64decode(raw_data).decode("utf-8"))
        except Exception:  # noqa: BLE001
            decoded_payload = {"raw": raw_data}

    trigger_source = str(decoded_payload.get("source", "cloud-scheduler"))
    result = await run_curation_cycle(trigger_source=trigger_source)
    return {"ok": True, "result": result}
