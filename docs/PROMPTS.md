# Reproducible Prompt Playbook (Companion to `AGENTS.md`)

This guide captures the complete, end-to-end sequence of prompts and real-world engineering decisions used to build and deploy **GCP AI Radar** (and its companion **OpenAI Architecture Studio**). Use it alongside [`AGENTS.md`](../AGENTS.md) to recreate the entire project from an empty repository.

Replace the placeholders below before running:
- `<YOUR_GITHUB_ORG>` — your GitHub username or org (e.g., `diegoopslabs`)
- `<YOUR_GCP_PROJECT_ID>` / `<YOUR_GCP_PROJECT_NUMBER>` — your GCP project ID and number
- `<YOUR_DOMAIN>` — your IAP-protected portal domain (e.g., `gemini.example.dev`)
- `<YOUR_SHOWCASE_DOMAIN>` — your public GitHub Pages subdomain (e.g., `radar.gemini.example.dev`)
- `<YOUR_DNS_ZONE>` — your Cloud DNS managed zone name
- `<YOUR_ADMIN_EMAIL>` — your Google Workspace / Cloud Identity email authorized on IAP

---

## Option A — Master Prompt (Recreate Everything in One Go)

Copy `AGENTS.md` into a fresh repo, then give your AI coding agent this prompt:

```text
Follow AGENTS.md to build and deploy a production-ready GCP AI Radar platform in <YOUR_GITHUB_ORG>/gcp-ai-radar:

1. /portal (Next.js App Router, strict TypeScript, Tailwind CSS v4, standalone Docker output):
   - Google Cloud / Material 3 light-first UI with FOUC-free light/dark toggle.
   - Sample Google AI PoC cards (MCP, A2A, ADK, Cloud Run, RAG, Memory) with client-side Mermaid.js diagrams inside a native <dialog> slide-over drawer.
   - Mutating API route POST /api/trigger-poc that cryptographically verifies X-Goog-IAP-JWT-Assertion (with a local dev bypass strictly gated on NODE_ENV === "development"), instantiates a template repo via GitHub REST API using a Secret Manager token, commits poc-spec.json, and dispatches the workflow.
   - Additional portal routes: /overview (DeepMind-inspired architecture showcase + Firestore access-request form) and /access (owner-only Approval Queue protected by IAP + ADMIN_EMAILS).

2. /agents (Python 3.12 managed with uv + Google ADK):
   - scout_agent.py (Gemini Flash triage over Google AI/Cloud RSS & Atom feeds).
   - architect_agent.py (Gemini Pro pattern synthesis, Mermaid.js validation, Firestore persistence).
   - pipeline.py composing both in an ADK SequentialAgent exposed via FastAPI /pubsub/trigger for Cloud Run.

3. /site (Public DeepMind-inspired static showcase for GitHub Pages):
   - Zero-cost static HTML/CSS/ES modules with adaptive light/dark theme, interactive Mermaid.js diagrams, blueprint preview, site/CNAME set to <YOUR_SHOWCASE_DOMAIN>, and an accessible Request Access form.
   - Add .github/ISSUE_TEMPLATE/access-request.yml and .github/workflows/access-request-approval.yml so every request enters `pending-approval` and only @<YOUR_GITHUB_ORG> can apply `approved` or `denied`.

4. /infra (Modular Terraform >= 1.8, zero static JSON keys):
   - Modules: wif (GitHub OIDC for <YOUR_GITHUB_ORG>/*), firestore (Native + composite indexes), secrets (Secret Manager), cloud_run_iap (Artifact Registry, private Cloud Run portal with INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER + IAP service-agent roles/run.invoker, External HTTPS LB + Google-managed SSL + HTTP->HTTPS redirect + IAP + optional Cloud DNS A & CNAME records), and pubsub_scheduler (Pub/Sub + DLQ + OIDC push + Cloud Scheduler cron).
   - Keep real GCP project IDs and secrets strictly in gitignored terraform.tfvars; commit only placeholder examples.
   - Ignore container image drift via lifecycle { ignore_changes = [template[0].containers[0].image] } so GitHub Actions OIDC deployments never conflict with Terraform.

5. CI/CD & Docs:
   - .github/workflows/deploy-portal.yml (keyless OIDC build, push to Artifact Registry, deploy to Cloud Run).
   - .github/workflows/deploy-pages.yml (deploy /site to GitHub Pages).
   - Comprehensive README.md and docs/ARCHITECTURE.md with native Mermaid.js diagrams.
   - Add .gcloudignore to /portal and /agents so Cloud Build uploads stay under 500 KB.

Verify with tsc --noEmit, next build, uv lock, python3 -m py_compile, terraform fmt -check -recursive, and terraform validate.
```

---

## Option B — Phased Prompt Playbook (Step-by-Step)

This mirrors the exact incremental workflow we followed so you can review and verify each milestone before moving on.

### Phase 1 — Scaffold the Core Monorepo & Local Preview
```text
Follow AGENTS.md to scaffold the initial project in <YOUR_GITHUB_ORG>/gcp-ai-radar.
Create:
- /portal Next.js App Router app with sample Google AI PoC cards, client-side Mermaid.js diagrams, and the "Trigger PoC in GitHub" slide-over drawer with IAP JWT verification
- /agents Python (uv) Google ADK skeleton (scout_agent.py, architect_agent.py, pipeline.py)
- /infra Terraform modules (Cloud Run, IAP, Firestore, Cloud Scheduler, Pub/Sub, Secret Manager, WIF)
- .github/workflows/deploy-portal.yml using keyless OIDC

Build the frontend, validate Terraform formatting/schemas and Python syntax, and start a local preview on http://localhost:3000.
```

### Phase 2 — Initialize Git & Publish Repository
```text
Verify .gitignore excludes .env*, *.tfvars (except terraform.tfvars.example), .terraform/, node_modules/, and .next/.
Initialize git on main, make the initial commit, and create a public GitHub repository <YOUR_GITHUB_ORG>/gcp-ai-radar via gh CLI (use HTTPS remote if SSH port 22 is blocked) and push main.
```

### Phase 3 — Bootstrap & Deploy to Google Cloud (`<YOUR_DOMAIN>`)
```text
Deploy everything to https://<YOUR_DOMAIN> in GCP project <YOUR_GCP_PROJECT_ID> using Cloud DNS zone <YOUR_DNS_ZONE>, authorizing user:<YOUR_ADMIN_EMAIL> on IAP:
1. Verify Application Default Credentials (ADC) match the account owning <YOUR_GCP_PROJECT_ID> and enable required GCP APIs (including cloudresourcemanager.googleapis.com and serviceusage.googleapis.com).
2. Bootstrap foundation resources first (APIs, Artifact Registry, Firestore, WIF, Secret Manager secret, IAP service identity).
3. Seed a placeholder version in Secret Manager so Cloud Run starts cleanly before a real GitHub PAT is added.
4. Add .gcloudignore to /portal and /agents, ensure Cloud Build service account has builder/registry/storage/logging IAM roles, and build & push portal:v1 and agents:v1 via Cloud Build.
5. Run full terraform apply to provision Cloud Run, IAP External HTTPS Load Balancer, HTTP->HTTPS redirect, Google-managed SSL cert, Cloud DNS A record, and Pub/Sub + Cloud Scheduler.
6. Set GitHub Actions secrets (GCP_WIF_PROVIDER, GCP_DEPLOYER_SA, GCP_PROJECT_ID) and verify HTTP 301 -> HTTPS 302 IAP redirect on https://<YOUR_DOMAIN>.
```

### Phase 4 — Public DeepMind-Style Showcase & Owner-Gated Access Approval
```text
Because https://<YOUR_DOMAIN> is locked behind IAP (and Workspace Domain Restricted Sharing blocks external accounts), build a public discovery + owner-approval layer:
1. Create a DeepMind-inspired public showcase in /site deployed via GitHub Pages (.github/workflows/deploy-pages.yml) with interactive Mermaid.js architecture diagrams, blueprint preview, light/dark toggle, and an accessible Request Access form.
2. Add .github/ISSUE_TEMPLATE/access-request.yml and .github/workflows/access-request-approval.yml so requests open as `pending-approval` and only @<YOUR_GITHUB_ORG> can apply `approved` or `denied`.
3. Add matching /overview (Vision & Architecture + Firestore Request Access form) and /access (owner-only Admin Approval Queue) routes inside /portal.
4. Expand README.md and docs/ARCHITECTURE.md with full Mermaid diagrams, security controls, and local/cloud setup instructions (zero real project IDs or secrets).
```

### Phase 5 — Bind Custom Subdomain (`<YOUR_SHOWCASE_DOMAIN>`)
```text
Publish the GitHub Pages showcase under custom subdomain <YOUR_SHOWCASE_DOMAIN>:
1. Add optional showcase_domain / showcase_cname_target support in Terraform to create a Cloud DNS CNAME record (<YOUR_SHOWCASE_DOMAIN>. -> <YOUR_GITHUB_ORG>.github.io.).
2. Add site/CNAME containing <YOUR_SHOWCASE_DOMAIN>, update links in README.md and docs/ARCHITECTURE.md, push to main, bind the custom domain via GitHub Pages API, wait for Let's Encrypt certificate approval, and enforce HTTPS (https_enforced=true).
```

### Phase 6 — (Optional) Share the HTTPS Load Balancer for a Second IAP App
```text
Extend the existing External HTTPS Load Balancer and IAP Terraform module to host a second private Cloud Run app (e.g., an OpenAI Architecture Studio on openai.<YOUR_BASE_DOMAIN>) at $0 extra Load Balancer forwarding-rule cost:
1. Add opt-in IAP_ENABLED=true mode with zero-dependency ES256 IAP JWT verification (using Node.js built-in node:crypto against Google's IAP JWKS) and ALLOWED_HOST / HTTPS Origin checks while preserving local loopback mode and unit tests.
2. Add a host_rule + path_matcher on the existing URL Map, a second IAP-protected Backend Service, a second Google-managed SSL certificate attached to the existing Target HTTPS Proxy, a Cloud DNS A record pointing to the shared static IP, and a dedicated Secret Manager slot.
3. Add a keyless OIDC GitHub Actions workflow reusing the same Workload Identity Pool.
```

---

## Hard-Won Gotchas Captured in This Playbook

Keeping these in mind saves hours when recreating the stack on a fresh GCP project:

1. **Chrome Profile Mismatch on `gcloud auth login`**: If you manage multiple Google accounts, `gcloud` may authenticate your default Chrome profile instead of your Workspace account. Use `gcloud auth login --no-launch-browser` and `gcloud auth application-default login --no-launch-browser`, opening the URL in the exact Chrome profile signed into your target GCP project.
2. **Bootstrap `cloudresourcemanager.googleapis.com` First**: On brand-new GCP projects, Terraform's `google_project_service` needs `cloudresourcemanager.googleapis.com` enabled before managing other APIs.
3. **Cloud Build `.gcloudignore` & Default Compute SA IAM**: `gcloud builds submit` ignores `.dockerignore` — always add `.gcloudignore` (excluding `node_modules/`, `.next/`, `.venv/`) or it uploads gigabytes. On modern GCP projects, grant `roles/cloudbuild.builds.builder`, `roles/artifactregistry.writer`, `roles/storage.objectAdmin`, and `roles/logging.logWriter` to the default Compute SA.
4. **Secret Manager Needs Version 1 Before Cloud Run Starts**: Cloud Run v2 revisions referencing `version = "latest"` fail if the secret has zero versions. Seed a clearly prefixed placeholder version (`ghp_replace_with_...` or `sk-placeholder-...`) and detect that prefix in app code.
5. **IAP Service Agent Needs `roles/run.invoker`**: With `INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER` and no `allUsers`, you must create `google_project_service_identity` for `iap.googleapis.com` and grant it `roles/run.invoker` on the Cloud Run service.
6. **Domain Restricted Sharing (`constraints/iam.allowedPolicyMemberDomains`)**: Google Workspace organizations block adding external `@gmail.com` or `allUsers` members to IAP/Cloud Run. Pairing a private IAP portal with a public GitHub Pages showcase + owner-approved access queue solves this cleanly without weakening org security.
7. **`.dev` Domains Enforce HSTS**: Browsers refuse plain HTTP on `*.dev`. If GitHub Pages was bound to a custom domain *before* DNS propagated, clear and re-set the CNAME via the Pages API to trigger immediate Let's Encrypt issuance, then enable `https_enforced: true`.
8. **Prevent Terraform vs. CI/CD Image Drift**: Add `lifecycle { ignore_changes = [template[0].containers[0].image] }` on Cloud Run services deployed by GitHub Actions so subsequent `terraform apply` runs don't roll back newer SHA-tagged container images.
