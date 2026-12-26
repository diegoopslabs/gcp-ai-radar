# Project: GCP AI Radar (`diegoopslabs/gcp-ai-radar`)

A dynamic, authorized internal developer portal on Google Cloud that curates the latest Google AI news, agentic patterns, and GCP products into portfolio-ready GitHub PoCs deployed via Terraform and GitHub Actions.

## Core Architecture & Stack
- **Portal (`/portal`)**: Next.js (App Router, TypeScript) + Tailwind CSS on Cloud Run.
- **Agents (`/agents`)**: Python managed with `uv` (never `venv`/`pip`) using Google Agent Development Kit (ADK).
  - `scout_agent.py`: Ingestion & triage of Google AI/Cloud feeds (fast/cheap Gemini model tier).
  - `architect_agent.py`: Synthesis, pattern mapping (MCP, A2A, ADK, Memory, Cloud Run), and Mermaid.js architecture diagram generation (reasoning Gemini model tier).
- **Database**: Firestore (stores news cards, Mermaid diagrams, PoC metadata, and deployment status).
- **Infrastructure (`/infra`)**: Terraform for Cloud Run, Firestore, Cloud Scheduler, Pub/Sub, Secret Manager, Identity-Aware Proxy (IAP), and Workload Identity Federation (WIF) for `diegoopslabs/*`.
- **CI/CD (`.github/workflows/`)**: GitHub Actions authenticating to GCP via OIDC / Workload Identity Federation (no static JSON service account keys).

## UI & Design System (Google Cloud / Material 3 Feel)
- Use a crisp, modern light-first aesthetic with a dark-mode toggle:
  - Canvas background: `#F8FAFD` (dark mode: `#0F172A`).
  - Surface cards: `#FFFFFF` (dark mode: `#1E293B`) with `rounded-2xl`, subtle `1px` borders (`#E0E3EB`), and minimal elevation.
  - Primary accent: Google Blue `#1A73E8` (hover `#1557B0`); status pills using soft semantic tints (green = Ready, blue = New, amber = In Progress).
  - Typography: Clean sans-serif (`Inter` or system geometric sans).
- Key UI views:
  1. Top app bar with search, pattern filter chips (`MCP`, `A2A`, `ADK`, `Cloud Run`, `RAG`), theme toggle, and signed-in IAP user badge.
  2. Responsive card grid showing summary, agentic pattern tag, PoC feasibility, and estimated deploy time.
  3. Slide-over detail drawer rendering the **Mermaid.js architecture diagram** and a **“Trigger PoC in GitHub”** action button.

## Security & Authorization Rules
- **IAP Protection**: Assume all portal traffic sits behind GCP Identity-Aware Proxy. Every mutating API route (especially `POST /api/trigger-poc`) must verify the `X-Goog-IAP-JWT-Assertion` header before executing GitHub actions (provide a clean local-dev bypass strictly gated on `NODE_ENV === "development"`).
- **GitHub Provisioning**: Call the GitHub REST API (`POST /repos/diegoopslabs/{template}/generate`) using a token loaded from Secret Manager (never hardcoded) to instantiate a PoC repo, commit `poc-spec.json`, and dispatch the workflow.
- **Zero Static Keys**: All Terraform and GitHub Actions workflows must use Workload Identity Federation (OIDC). Never generate or request JSON service account key files.

## Coding & Repo Conventions
- Prefer small, composable modules and strict TypeScript types (`strict: true`).
- Use `uv` commands (`uv sync`, `uv run`) for all Python agent work and keep `pyproject.toml` clean.
- Always run `npm run build` / type checks for `/portal` and `terraform fmt -check` for `/infra` after structural edits.
- When verifying UI changes, launch the local dev server and inspect the rendered app in the browser.
- Do not modify or commit `.env` files, secrets, or real GCP project IDs—use `.env.example` and `terraform.tfvars.example` with placeholders.