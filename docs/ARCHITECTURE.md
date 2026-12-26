# GCP AI Radar — Architecture & Operations Guide

This document details the runtime topology, security boundaries, Terraform modules, and operational workflows powering **GCP AI Radar**.

---

## 1. System Topology

```mermaid
flowchart TB
  subgraph Edge["Edge & Identity"]
    DNS["Cloud DNS Managed Zone"]
    Cert["Google-Managed SSL Cert"]
    HTTP["HTTP :80 -> 301 HTTPS Redirect"]
    HTTPS["External HTTPS Load Balancer :443"]
    IAP["Identity-Aware Proxy (Google-Managed OAuth)"]
  end

  subgraph Compute["Cloud Run v2 (us-central1)"]
    Portal["gcp-ai-radar-portal\n(Next.js 15 Standalone)\nIngress: Internal + Cloud LB"]
    Agents["gcp-ai-radar-agents\n(Python 3.12 uv + Google ADK)\nIAM Authenticated"]
  end

  subgraph DataAI["Data, Secrets & Vertex AI"]
    FS[("Firestore Native\nradar_cards / access_requests")]
    SM["Secret Manager\ngcp-ai-radar-github-token"]
    Vertex["Vertex AI\nGemini Flash + Gemini Pro"]
    AR["Artifact Registry\nDocker Images"]
  end

  subgraph Events["Scheduled Orchestration"]
    Sched["Cloud Scheduler\n0 7 * * * America/New_York"]
    Topic["Pub/Sub Topic\ngcp-ai-radar-curation-triggers"]
    DLQ["Pub/Sub DLQ\ngcp-ai-radar-curation-dlq"]
  end

  DNS --> HTTP
  DNS --> HTTPS
  Cert -.-> HTTPS
  HTTPS --> IAP
  IAP -->|"Signed JWT + Run Invoker SA"| Portal
  Portal --> FS
  Portal --> SM
  Sched --> Topic
  Topic -->|"OIDC Push"| Agents
  Topic -.->|"Max 5 Retries"| DLQ
  Agents --> Vertex
  Agents --> FS
  AR -.-> Portal
  AR -.-> Agents
```

---

## 2. Core Workflows

### 2.1 Autonomous Curation (`Scout -> Architect`)

```mermaid
sequenceDiagram
  autonumber
  participant CS as Cloud Scheduler
  participant PS as Pub/Sub Push (OIDC)
  participant Fast as Cloud Run: pipeline.py
  participant Scout as Scout Agent (Gemini Flash)
  participant Arch as Architect Agent (Gemini Pro)
  participant FS as Firestore Native

  CS->>PS: Daily JSON Trigger Event
  PS->>Fast: POST /pubsub/trigger (OIDC Bearer)
  Fast->>Scout: Run ADK SequentialAgent Step 1
  Scout->>Scout: fetch_google_ai_feeds() + tag_candidate_patterns()
  Scout-->>Arch: session.state["triaged_candidates"]
  Arch->>Arch: Synthesize Pattern + Mermaid Diagram
  Arch->>Arch: validate_mermaid_diagram()
  Arch->>FS: save_radar_card() -> radar_cards/{id}
```

### 2.2 One-Click GitHub PoC Provisioning

```mermaid
sequenceDiagram
  autonumber
  participant User as Authorized Engineer
  participant IAP as Identity-Aware Proxy
  participant API as POST /api/trigger-poc
  participant GH as GitHub REST API (diegoopslabs/*)
  participant FS as Firestore Native

  User->>IAP: Click "Trigger PoC in GitHub"
  IAP->>API: Forward Request + X-Goog-IAP-JWT-Assertion
  API->>API: verifyIapHeaders() against Google IAP Public Keys
  API->>GH: POST /repos/diegoopslabs/{template}/generate
  API->>GH: PUT /repos/diegoopslabs/{newRepo}/contents/poc-spec.json
  API->>GH: POST /repos/diegoopslabs/{newRepo}/actions/workflows/deploy-poc.yml/dispatches
  API->>FS: Update card status -> "In Progress" + deployedRepoUrl
  API-->>User: 201 Created (Repo URL + Dispatch Status)
```

---

## 3. Terraform Module Breakdown (`/infra`)

| Module | Resources Provisioned | Key Security Controls |
|---|---|---|
| `modules/wif` | Workload Identity Pool, GitHub OIDC Provider, `gh-actions-ai-radar` SA, least-privilege IAM roles | `attribute_condition` restricted to `assertion.repository_owner == 'diegoopslabs'`; zero static JSON keys |
| `modules/firestore` | Firestore Native `(default)` database (`nam5`), composite indexes (`primaryPattern` + `publishedAt`, `status` + `publishedAt`) | `DELETE_PROTECTION_ENABLED`, optimistic concurrency |
| `modules/secrets` | `gcp-ai-radar-github-token` Secret Manager secret | Automatic replication; `roles/secretmanager.secretAccessor` granted solely to `ai-radar-portal` SA |
| `modules/cloud_run_iap` | Artifact Registry, Portal & Agents Cloud Run v2 services, Runtime SAs, IAP Service Identity, External HTTPS LB, Managed SSL Cert, HTTP→HTTPS Redirect, optional Cloud DNS `A` record | Portal uses `INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER`; only IAP service agent holds `roles/run.invoker`; IAP enforces OAuth + `roles/iap.httpsResourceAccessor` |
| `modules/pubsub_scheduler` | Trigger & DLQ Pub/Sub topics, push invoker SA, OIDC push subscription, Cloud Scheduler cron job | `ai-radar-pubsub-push` SA holds `roles/run.invoker` on `gcp-ai-radar-agents`; 5-attempt dead-letter policy |

---

## 4. Access Request & Approval Operations

GCP AI Radar supports a dual-layer explicit approval model so external users can request access without exposing the private Cloud Run portal:

1. **Public Intake (GitHub Pages → GitHub Issues)**:
   - Visitors use the DeepMind-inspired site at `https://diegoopslabs.github.io/gcp-ai-radar/#request-access`.
   - Submitting opens a structured GitHub Issue labeled `access-request` and `pending-approval`.
   - `.github/workflows/access-request-approval.yml` ensures only `@diegoopslabs` can apply `approved` or `denied` (automatically reverting unauthorized label attempts).
2. **Internal Admin Queue (`/access` inside Portal)**:
   - Authenticated owners (listed in `ADMIN_EMAILS`) can review Firestore-backed requests at `https://gemini.kubedog.dev/access`, record `Approved` or `Denied` decisions with notes, and copy the exact `gcloud iap web add-iam-policy-binding` grant command.
3. **Granting IAP Access**:
   - Add the approved principal to `iap_authorized_members` in local `infra/terraform.tfvars` and run `terraform apply`, or run the copied `gcloud iap web add-iam-policy-binding` command.
   - *Note*: Projects under a Google Workspace organization with `constraints/iam.allowedPolicyMemberDomains` enforce domain-scoped IAP principals.
