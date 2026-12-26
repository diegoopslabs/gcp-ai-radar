# GCP AI Radar (`diegoopslabs/gcp-ai-radar`)

An IAP-protected internal developer portal on Google Cloud that curates Google AI news, agentic architecture blueprints (MCP, A2A, ADK, Memory, Cloud Run, RAG), and one-click GitHub PoC provisioning powered by Terraform and keyless GitHub Actions (OIDC / Workload Identity Federation).

## Repository Layout

- `portal/` — Next.js App Router (TypeScript strict mode, Tailwind CSS v4, client-side Mermaid.js diagrams, IAP JWT verification, GitHub PoC provisioning API).
- `agents/` — Python (`uv`) Google ADK `SequentialAgent` skeleton (`scout_agent.py` on Gemini Flash + `architect_agent.py` on Gemini Pro) with a FastAPI Pub/Sub push handler for Cloud Run.
- `infra/` — Composable Terraform modules for Workload Identity Federation (`diegoopslabs/*`), Cloud Run, External HTTPS Load Balancer + Identity-Aware Proxy (IAP), Firestore Native, Secret Manager, Cloud Scheduler, and Pub/Sub.
- `.github/workflows/deploy-portal.yml` — Keyless OIDC CI/CD pipeline deploying `/portal` to Cloud Run.

## Local Quickstart

### 1. Portal (`/portal`)

```bash
cd portal
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. In `NODE_ENV=development`, IAP JWT verification uses a local-dev bypass (`DEV_IAP_USER_EMAIL`) and `POST /api/trigger-poc` runs in safe dry-run mode unless a live `GITHUB_TOKEN` is configured.

### 2. ADK Agents (`/agents`)

```bash
cd agents
cp .env.example .env
uv sync
uv run uvicorn pipeline:app --reload --port 8081
```

### 3. Infrastructure (`/infra`)

```bash
cd infra
cp terraform.tfvars.example terraform.tfvars
terraform fmt -check -recursive
terraform init
terraform plan
```
