# GCP AI Radar (`diegoopslabs/gcp-ai-radar`)

> **Autonomous Research-to-Production on Google Cloud** — Curating Google AI releases, agentic protocols (`MCP`, `A2A`, `ADK`, `Memory`, `RAG`), and `Cloud Run` innovations into interactive Mermaid.js architecture blueprints and one-click GitHub + Terraform PoC repositories.

- **Public DeepMind-Style Showcase & Access Request**: https://radar.gemini.kubedog.dev
- **Live IAP-Protected Developer Portal**: https://gemini.kubedog.dev *(requires explicit owner approval)*
- **Deep-Dive Architecture & Runbooks**: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **How AI Works Here & GCP AI Options Guide**: [docs/GCP_AI_GUIDE.md](./docs/GCP_AI_GUIDE.md)
- **Reproducible Prompt Playbook**: [docs/PROMPTS.md](./docs/PROMPTS.md) *(companion to [`AGENTS.md`](./AGENTS.md))*

---

## Why GCP AI Radar?

Google Cloud and Google DeepMind ship new agent frameworks, protocols, and serverless AI primitives every week. **GCP AI Radar** automates the full pipeline from release note to deployable infrastructure:

1. **Scout (`Gemini Flash`)**: Daily scheduled ADK agent ingests Google Cloud AI, Developers, and ADK feeds, scoring high-signal engineering announcements.
2. **Architect (`Gemini Pro`)**: Synthesizes triaged candidates into agentic patterns (`MCP`, `A2A`, `ADK`, `Cloud Run`, `RAG`, `Memory`), validates a Mermaid.js system diagram, estimates feasibility & deploy time, and persists cards to Firestore.
3. **Portal (`Next.js 15` on Cloud Run + IAP)**: Authorized engineers browse blueprints, inspect interactive Mermaid diagrams in a slide-over drawer, and click **Trigger PoC in GitHub** to instantiate a template repo under `diegoopslabs/*`, commit `poc-spec.json`, and dispatch a keyless OIDC Terraform workflow.
4. **Public Showcase & Owner-Gated Access**: Anyone can explore the vision, diagrams, and blueprint catalog on the public DeepMind-inspired site and submit an **Access Request** that remains `Pending Approval` until explicitly approved by `@diegoopslabs`.

---

## End-to-End Architecture

```mermaid
flowchart LR
  subgraph Public["Public Discovery & Access Gate"]
    Visitor["External Visitor"] --> Pages["GitHub Pages: DeepMind Showcase"]
    Pages -->|"Request Access"| Gate["GitHub Issue + Owner Approval Gate"]
    Gate -->|"Explicit @diegoopslabs Approval"| Owner["Portal Owner"]
  end

  subgraph PortalPlane["Zero-Trust Portal Plane (Google Cloud)"]
    Eng["Authorized Engineer"] -->|"HTTPS / TLS 1.3"| DNS["Cloud DNS (gemini.kubedog.dev)"]
    DNS --> LB["External HTTPS Load Balancer + IAP"]
    LB -->|"Signed IAP JWT"| Portal["Cloud Run: Next.js Portal"]
    Portal -->|"Read Blueprints & Access Queue"| FS[("Firestore Native")]
    Portal -->|"Secret Mount"| SM["Secret Manager (GitHub PAT)"]
    Portal -->|"Template Generate + Dispatch"| GH["GitHub (diegoopslabs/*)"]
  end

  subgraph AgentPlane["Autonomous ADK Curation Plane"]
    Sched["Cloud Scheduler (Daily)"] -->|"Publish"| PS["Pub/Sub + DLQ"]
    PS -->|"OIDC Push"| Agents["Cloud Run: ADK SequentialAgent"]
    Agents -->|"Flash Triage + Pro Synthesis"| Vertex["Vertex AI Gemini"]
    Agents -->|"Upsert Cards + Mermaid"| FS
  end

  subgraph CICD["Keyless CI/CD"]
    GHA["GitHub Actions (OIDC)"] -->|"Workload Identity Federation"| AR["Artifact Registry"]
    AR --> Portal
  end
```

---

## Requesting Access (Owner Approval Required)

Access to **https://gemini.kubedog.dev** is strictly gated behind **Google Cloud Identity-Aware Proxy (IAP)** and is never auto-provisioned:

1. Visit the public showcase at **https://radar.gemini.kubedog.dev/#request-access** (or open a [Request Portal Access](https://github.com/diegoopslabs/gcp-ai-radar/issues/new?template=access-request.yml) issue directly).
2. Submit your name, Google account email, organization/role, and intended use.
3. `.github/workflows/access-request-approval.yml` tags the request as `pending-approval` and enforces that **only `@diegoopslabs`** can apply `approved` or `denied`.
4. Authorized owners can also manage Firestore-backed requests inside the portal at **`https://gemini.kubedog.dev/access`**.
5. After explicit approval, the owner grants `roles/iap.httpsResourceAccessor` on the IAP backend service.

```mermaid
sequenceDiagram
  autonumber
  participant Visitor as Requester
  participant Showcase as Public Showcase (GitHub Pages)
  participant Gate as GitHub Issue / Firestore Queue
  participant Owner as Diego (@diegoopslabs)
  participant IAP as Google Cloud IAP
  Visitor->>Showcase: Explore Architecture & Submit Request
  Showcase->>Gate: Create Pending Access Request
  Gate-->>Owner: Notify for Explicit Review
  Owner->>Gate: Approve or Deny (Owner-Only Enforced)
  Owner->>IAP: Grant roles/iap.httpsResourceAccessor
  IAP-->>Visitor: Authorized Entry to gemini.kubedog.dev
```

---

## Repository Structure

| Path | Stack | Purpose |
|---|---|---|
| [`portal/`](./portal) | Next.js 15 (App Router), strict TypeScript, Tailwind CSS v4, Mermaid.js | IAP-protected portal with Radar Catalog (`/`), DeepMind-style Vision & Architecture (`/overview`), Owner Access Approval Queue (`/access`), IAP JWT verifier, and GitHub PoC provisioning API (`/api/trigger-poc`). |
| [`agents/`](./agents) | Python 3.12 (`uv`), Google ADK, FastAPI, Pydantic | `SequentialAgent` pipeline pairing `scout_agent.py` (Gemini Flash triage) and `architect_agent.py` (Gemini Pro synthesis & Mermaid validation), exposed as an OIDC Pub/Sub push worker on Cloud Run. |
| [`site/`](./site) | Vanilla HTML/CSS/ES Modules, Mermaid.js 11 | Public DeepMind-inspired showcase frontend deployed to GitHub Pages with interactive diagrams, light/dark toggle, and accessible owner-gated access request form. |
| [`infra/`](./infra) | Terraform (`>= 1.8`, `google` & `google-beta`) | Modular GCP infrastructure: Cloud Run v2, External HTTPS LB + IAP + Google-managed SSL, Cloud DNS, Firestore Native, Pub/Sub + DLQ + Cloud Scheduler, Secret Manager, and Workload Identity Federation (`diegoopslabs/*`). |
| [`.github/workflows/`](./.github/workflows) | GitHub Actions | `deploy-portal.yml` (keyless OIDC build & Cloud Run deploy), `deploy-pages.yml` (GitHub Pages showcase deploy), and `access-request-approval.yml` (owner-only approval enforcement). |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Markdown + Mermaid | Detailed sequence diagrams, security controls, IAM matrix, and operational runbooks. |
| [`docs/GCP_AI_GUIDE.md`](./docs/GCP_AI_GUIDE.md) | Markdown + Mermaid | Explains how AI is used across the solution and maps the 5 layers of Google Cloud AI tools & options. |
| [`docs/PROMPTS.md`](./docs/PROMPTS.md) | Markdown | Companion prompt playbook (master prompt + 6 phased prompts + gotchas) to recreate the entire project alongside [`AGENTS.md`](./AGENTS.md). |

---

## Security & Zero-Trust Design

- **Zero Static JSON Keys**: GitHub Actions authenticates to GCP exclusively through **Workload Identity Federation (OIDC)** scoped to `assertion.repository_owner == 'diegoopslabs'`.
- **Cryptographic IAP Verification**: Every mutating portal API route (`POST /api/trigger-poc`, `GET/POST /api/access-requests`, `POST /api/access-requests/[id]/decision`) verifies `X-Goog-IAP-JWT-Assertion` against Google's rotating IAP public keys via `google-auth-library` (with a local-dev bypass strictly gated on `NODE_ENV === "development"`).
- **Private Cloud Run Ingress**: `gcp-ai-radar-portal` restricts ingress to `INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER` and allows invocation only by the Google-managed IAP Service Agent (`service-<PROJECT_NUMBER>@gcp-sa-iap.iam.gserviceaccount.com`).
- **Secret Manager Isolation**: GitHub provisioning tokens live exclusively in Secret Manager (`gcp-ai-radar-github-token`) mounted at runtime to the portal's least-privilege service account.
- **No Committed Secrets or Project IDs**: All tracked configuration uses placeholders (`.env.example`, `terraform.tfvars.example`); local `.env*` and `*.tfvars` are strictly gitignored.

---

## Local Development Quickstart

### 1. Portal (`/portal`)

```bash
cd portal
cp .env.example .env.local
npm install
npm run dev
```

Visit `http://localhost:3000` (Catalog), `http://localhost:3000/overview` (DeepMind-style Architecture & Request Form), and `http://localhost:3000/access` (Owner Approval Queue). In `NODE_ENV=development`, IAP uses a local bypass and PoC triggering runs in safe dry-run mode unless `GITHUB_TOKEN` is configured.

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
# Edit terraform.tfvars with your GCP project ID, project number, domain, and IAP members
cp backend.hcl.example backend.hcl
# Edit backend.hcl with your private state bucket
terraform fmt -check -recursive
terraform init -backend-config=backend.hcl
terraform validate
terraform plan
terraform apply
```

To plan and apply from GitHub with an approval step, see [`infra/bootstrap`](./infra/bootstrap/README.md).

### 4. GitHub Actions CI/CD Secrets

After `terraform apply`, set these three repository secrets in GitHub (`Settings → Secrets and variables → Actions`):

| Secret | Source |
|---|---|
| `GCP_WIF_PROVIDER` | Terraform output `wif_provider_name` |
| `GCP_DEPLOYER_SA` | Terraform output `github_deployer_service_account` |
| `GCP_PROJECT_ID` | Your Google Cloud project ID |

To enable live one-click repository generation from the **"Trigger PoC in GitHub"** drawer, add a fine-grained GitHub PAT (`Contents`, `Workflows`, `Administration` read/write on `diegoopslabs/*`) as a new version on the `gcp-ai-radar-github-token` secret in Google Cloud Secret Manager.
