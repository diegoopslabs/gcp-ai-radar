# How AI Works in GCP AI Radar — & Guide to Google Cloud AI Options

This guide explains **where and how AI is used** across our `kubedog.dev` architecture (and where we intentionally use **deterministic code + human approval** instead of AI), followed by a structured map of the **AI tools and options Google Cloud provides**.

---

## 1. How We Use AI Here (End-to-End AI Value Chain)

Rather than putting a single LLM in charge of everything, our architecture splits responsibilities into **cost-tiered AI stages** wrapped in **deterministic guardrails**:

```mermaid
flowchart TB
  subgraph Trigger["1. Autonomous Trigger (Zero Manual Polling)"]
    Feeds["Google AI, Cloud & ADK Release Feeds"]
    Sched["Cloud Scheduler (Daily) -> Pub/Sub OIDC"]
  end

  subgraph AI["2. Dual-Tier AI Reasoning (Google ADK on Cloud Run)"]
    Scout["Scout Agent — Gemini Flash\nFast & low-cost triage:\nfilters noise, tags patterns, picks top signals"]
    Arch["Architect Agent — Gemini Pro\nDeep reasoning:\nsynthesizes architecture, writes Mermaid.js & PoC spec"]
    Validate["Deterministic Tool Check\nValidates Mermaid syntax & strict Pydantic schema"]
    Scout -->|"Top 3-5 Candidates"| Arch
    Arch --> Validate
  end

  subgraph Store["3. System of Record & Zero-Trust Edge"]
    FS[("Firestore Native\nCurated Blueprints & Access Queue")]
    IAP["Google Cloud IAP\nVerifies identity before Cloud Run wakes up"]
  end

  subgraph Human["4. Human-in-the-Loop Execution"]
    Portal["Developer Portal (gemini.kubedog.dev)\nInspect Mermaid diagram, feasibility & deploy time"]
    Action["Human clicks 'Trigger PoC in GitHub'\nCreates repo + poc-spec.json + Keyless OIDC CI/CD"]
  end

  Feeds --> Scout
  Sched --> Scout
  Validate --> FS
  FS --> Portal
  IAP --> Portal
  Portal --> Action
```

### Why This Design Works in Production
- **Right model for the right job**: `Gemini Flash` handles high-volume reading and filtering cheaply; `Gemini Pro` is invoked only on the top filtered items that require architectural reasoning.
- **AI proposes, deterministic code validates**: Before anything hits Firestore, deterministic Python tools validate Mermaid directives and enforce a strict Pydantic schema (`models.py`).
- **Humans hold the deploy button**: AI never runs `terraform apply` or provisions cloud infrastructure autonomously — an IAP-authenticated engineer reviews the blueprint first.
- **Multi-provider parity**: Our companion **OpenAI Architecture Studio** (`openai.kubedog.dev` / `idp.openai.kubedog.dev`) demonstrates the same guardrail philosophy using OpenAI's Responses API + a non-AI schema reviewer + fixed Terraform templates.

---

## 2. How Google Cloud AI Tools Work & What Options GCP Provides

Google Cloud's AI stack is organized into **five composable layers** — you can adopt a single API or combine all five into a full enterprise agent platform:

```mermaid
flowchart TB
  L5["Layer 5: Security, Governance & Ops\nIAP · Workload Identity Federation · Secret Manager · Model Armor · Cloud Trace"]
  L4["Layer 4: Grounding, Memory & Enterprise Data\nFirestore Vector · AlloyDB ScaNN · Vertex AI Search · BigQuery AI · Memory Bank"]
  L3["Layer 3: Agent Runtimes & Serverless Compute\nCloud Run (CPU & L4 GPUs) · Vertex AI Agent Engine · GKE Autopilot"]
  L2["Layer 2: Agent Frameworks & Open Protocols\nGoogle ADK · MCP (Model Context Protocol) · A2A (Agent2Agent)"]
  L1["Layer 1: Foundation Models (Vertex AI Model Garden)\nGemini Flash / Pro · Gemma Open Weights · Partner Models (Claude, Llama) · Imagen / Veo"]

  L5 --> L4 --> L3 --> L2 --> L1
```

### Detailed Options Matrix

| Layer | GCP Tool / Service | How It Works | Best Used For | Used in GCP AI Radar? |
|---|---|---|---|---|
| **Models** | **Vertex AI — Gemini Flash** | Low-latency, cost-efficient multimodal model via Vertex AI IAM auth | High-volume triage, extraction, classification, real-time UX | **Yes** (`scout_agent.py`) |
| **Models** | **Vertex AI — Gemini Pro** | High-reasoning model with long context and structured outputs | System design, code synthesis, complex multi-step planning | **Yes** (`architect_agent.py`) |
| **Models** | **Vertex AI Model Garden (Gemma, Claude, Llama)** | Unified catalog to deploy open-weights or partner models with GCP billing & IAM | Self-hosted open weights, vendor diversity, regulated workloads | Featured blueprint (`Gemma 3 vLLM`) |
| **Agents** | **Google Agent Development Kit (ADK)** | Code-first framework (`LlmAgent`, `SequentialAgent`, `ParallelAgent`, tools, session state) | Production multi-agent orchestration with typed tools & testing | **Yes** (`/agents/pipeline.py`) |
| **Protocols** | **MCP & MCP Toolbox for Databases** | Standardized HTTP/stdio tool interface connecting agents to databases & APIs safely | Governed agent access to BigQuery, Cloud SQL, AlloyDB, Spanner | Featured blueprint (`MCP Toolbox`) |
| **Protocols** | **Agent2Agent (A2A) Protocol** | Open protocol using signed `agent.json` Agent Cards + streaming SSE tasks | Cross-team / cross-vendor multi-agent collaboration | Featured blueprint (`A2A Triage Mesh`) |
| **Runtime** | **Cloud Run (CPU & NVIDIA L4 GPUs)** | Scale-to-zero serverless containers with native IAM, VPC egress, and GCS FUSE | Web portals, ADK event workers, MCP servers, burst GPU inference | **Yes** (`portal` + `agents`) |
| **Runtime** | **Vertex AI Agent Engine** | Fully managed agent hosting with built-in scaling, evaluation, tracing & Memory Bank | Managed enterprise agents without maintaining containers | Featured blueprint (`Memory Bank`) |
| **Runtime** | **GKE (Google Kubernetes Engine)** | Full Kubernetes orchestration with GPU/TPU node pools | High-throughput model serving, custom inference stacks, fine-tuning | Enterprise scale-out option |
| **Data & RAG** | **Firestore Native (+ Vector Search)** | Serverless document store with real-time sync and built-in vector similarity | App state, curated blueprints, access queues, episodic agent memory | **Yes** (`radar_cards`, `access_requests`) |
| **Data & RAG** | **AlloyDB (ScaNN) & Vertex AI Search** | High-recall PostgreSQL vector indexing (`ScaNN`) + managed reranking & grounding | Large-scale enterprise RAG with citations over runbooks & docs | Featured blueprint (`Hybrid RAG`) |
| **Data & RAG** | **BigQuery ML & BigQuery AI** | Invoke Gemini (`ML.GENERATE_TEXT`) and embeddings directly inside SQL | Batch enrichment, analytics summarization, warehouse-scale AI | Enterprise analytics option |
| **Security** | **Identity-Aware Proxy (IAP)** | Zero-Trust identity verification at the Load Balancer edge before compute starts | Internal developer portals & private AI apps with zero VPN | **Yes** (`gemini.kubedog.dev`, `openai.kubedog.dev`) |
| **Security** | **WIF + Secret Manager + Model Armor** | Keyless OIDC auth, encrypted runtime secret mounts, and prompt/PII safety filtering | Zero static JSON keys, enterprise compliance, prompt-injection defense | **Yes** (WIF + Secret Manager) |

---

## 3. Quick Decision Guide: Which GCP AI Option Should You Pick?

- **Need an AI feature inside a web app or scheduled backend?** → Start with **Vertex AI Gemini Flash/Pro** + **Cloud Run** (scale-to-zero, IAM auth, lowest operational overhead).
- **Building a multi-step or multi-agent workflow?** → Use **Google ADK** (`SequentialAgent` / `ParallelAgent`), deploy on **Cloud Run** for full container control or **Vertex AI Agent Engine** for managed sessions, evaluation, and Memory Bank.
- **Connecting agents to enterprise databases?** → Expose read/write tools through **MCP Toolbox on Cloud Run** instead of giving agents raw DB credentials.
- **Need grounded answers over private docs?** → Use **Vertex AI Search** for fastest managed RAG, or **AlloyDB ScaNN + Vertex AI Ranking API** when you need SQL + hybrid vector search.
- **Hosting open-weights models (like Gemma 3)?** → Start on **Cloud Run GPUs (L4)** for bursty/scale-to-zero inference; move to **GKE** or **Vertex AI Endpoints** for steady high-QPS traffic.
- **Locking down internal AI tools?** → Always front with **Identity-Aware Proxy (IAP)**, use **Workload Identity Federation** for CI/CD, and keep human approval in front of destructive or billable actions.
