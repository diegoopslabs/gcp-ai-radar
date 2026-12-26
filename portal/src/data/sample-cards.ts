import type { RadarCard } from "@/types/radar";

export const AGENT_PATTERNS = [
  "MCP",
  "A2A",
  "ADK",
  "Cloud Run",
  "RAG",
  "Memory",
] as const;

export const SAMPLE_RADAR_CARDS: RadarCard[] = [
  {
    id: "mcp-bigquery-cloud-run",
    title: "Managed MCP Toolbox for BigQuery & Cloud SQL on Cloud Run",
    summary:
      "Expose governed BigQuery and Cloud SQL analytical tools over streamable HTTP MCP endpoints backed by Cloud Run IAM and Workload Identity.",
    architectNotes:
      "Uses Google's MCP Toolbox pattern behind an internal Cloud Run service with IAM invoker enforcement. Agents connect over Streamable HTTP with short-lived OIDC tokens, eliminating static database credentials while enabling zero-downtime tool schema rollouts.",
    primaryPattern: "MCP",
    patterns: ["MCP", "Cloud Run"],
    status: "Ready",
    feasibility: "High",
    estimatedDeployTime: "8 min",
    publishedAt: "2026-12-22",
    sourceName: "Google Cloud Blog",
    sourceUrl: "https://cloud.google.com/blog/products/ai-machine-learning",
    geminiTier: "Flash",
    mermaidDiagram: `flowchart LR
  User["ADK Client / IDE Agent"] -->|"OIDC + Streamable HTTP"| Run["Cloud Run: MCP Toolbox Server"]
  Run -->|"Workload Identity"| BQ[("BigQuery Dataset")]
  Run -->|"Cloud SQL Auth Proxy"| SQL[("Cloud SQL Postgres")]
  Run -->|"Audit Trail"| Log["Cloud Logging & Trace"]`,
    pocSpec: {
      templateRepo: "poc-template-mcp-cloudrun",
      defaultRepoName: "poc-mcp-bigquery-toolbox",
      gcpServices: ["Cloud Run", "BigQuery", "Cloud SQL", "Artifact Registry"],
      estimatedDeployMinutes: 8,
      workflowFile: "deploy-poc.yml",
      terraformModule: "infra/mcp-toolbox",
    },
  },
  {
    id: "a2a-incident-triage-mesh",
    title: "Multi-Agent Incident Triage Mesh with A2A Protocol & ADK",
    summary:
      "Coordinate specialized Cloud Logging, GKE Diagnostics, and Rollback agents across team boundaries using signed Agent Cards and the A2A task lifecycle.",
    architectNotes:
      "Demonstrates an A2A coordinator built with Google ADK that discovers remote specialist agents via `/.well-known/agent.json`, streams SSE task updates, and enforces human-in-the-loop approval before triggering a Cloud Deploy rollback.",
    primaryPattern: "A2A",
    patterns: ["A2A", "ADK", "Cloud Run"],
    status: "New",
    feasibility: "High",
    estimatedDeployTime: "12 min",
    publishedAt: "2026-12-24",
    sourceName: "Google Developers AI",
    sourceUrl: "https://developers.googleblog.com/",
    geminiTier: "Pro",
    mermaidDiagram: `sequenceDiagram
  autonumber
  participant Alert as Cloud Monitoring Alert
  participant Coord as Coordinator Agent (ADK)
  participant Logs as Log Analyst Agent (A2A)
  participant Deploy as Rollback Agent (A2A)
  Alert->>Coord: Webhook Incident Payload
  Coord->>Logs: POST /tasks/sendSubscribe (A2A)
  Logs-->>Coord: SSE Root Cause Hypothesis
  Coord->>Deploy: POST /tasks/send (Dry-Run Plan)
  Deploy-->>Coord: Approval Artifact & Rollback Diff`,
    pocSpec: {
      templateRepo: "poc-template-a2a-mesh",
      defaultRepoName: "poc-a2a-incident-triage",
      gcpServices: ["Cloud Run", "Vertex AI", "Cloud Logging", "Pub/Sub"],
      estimatedDeployMinutes: 12,
      workflowFile: "deploy-poc.yml",
      terraformModule: "infra/a2a-mesh",
    },
  },
  {
    id: "adk-sequential-research-pipeline",
    title: "ADK Scout-to-Architect News Pipeline on Cloud Run & Pub/Sub",
    summary:
      "Event-driven Google ADK SequentialAgent pairing Gemini Flash triage with Gemini Pro synthesis, structured Pydantic outputs, and Firestore persistence.",
    architectNotes:
      "Separates high-volume RSS/GitHub feed triage on a low-latency Flash model from deep architectural reasoning on a Pro model. Triggered nightly by Cloud Scheduler over Pub/Sub with dead-letter retries and idempotent Firestore upserts.",
    primaryPattern: "ADK",
    patterns: ["ADK", "Cloud Run"],
    status: "Ready",
    feasibility: "High",
    estimatedDeployTime: "6 min",
    publishedAt: "2026-12-20",
    sourceName: "Google ADK Releases",
    sourceUrl: "https://google.github.io/adk-docs/",
    geminiTier: "Pro",
    mermaidDiagram: `flowchart TD
  Sched["Cloud Scheduler (Cron)"] -->|"Publish Event"| Topic["Pub/Sub Topic"]
  Topic -->|"Push OIDC"| Worker["Cloud Run: ADK Pipeline"]
  subgraph ADK["ADK SequentialAgent"]
    Scout["Scout Agent (Gemini Flash)"] -->|"Triaged Items"| Arch["Architect Agent (Gemini Pro)"]
  end
  Worker --> ADK
  Arch -->|"Upsert Card + Mermaid"| FS[("Firestore Native")]`,
    pocSpec: {
      templateRepo: "poc-template-adk-pipeline",
      defaultRepoName: "poc-adk-news-pipeline",
      gcpServices: ["Cloud Run", "Cloud Scheduler", "Pub/Sub", "Firestore"],
      estimatedDeployMinutes: 6,
      workflowFile: "deploy-poc.yml",
      terraformModule: "infra/adk-pipeline",
    },
  },
  {
    id: "vertex-rag-grounding-alloydb",
    title: "Hybrid Enterprise RAG with Vertex AI Search & AlloyDB ScaNN",
    summary:
      "Combine dense vector retrieval using AlloyDB ScaNN indexes with Vertex AI Reranker and grounded citations for internal engineering runbooks.",
    architectNotes:
      "Ingests Markdown ADRs and Terraform docs from Cloud Storage via Eventarc into AlloyDB with pgvector + ScaNN. Queries blend BM25 lexical matching and semantic recall, then pass top-20 chunks through Vertex AI Ranking API before Gemini synthesis.",
    primaryPattern: "RAG",
    patterns: ["RAG", "Cloud Run"],
    status: "In Progress",
    feasibility: "Medium",
    estimatedDeployTime: "18 min",
    publishedAt: "2026-12-19",
    sourceName: "Vertex AI Release Notes",
    sourceUrl: "https://cloud.google.com/vertex-ai/docs/release-notes",
    geminiTier: "Pro",
    mermaidDiagram: `flowchart LR
  GCS[("Cloud Storage Docs")] -->|"Eventarc"| Ingest["Cloud Run Ingest Job"]
  Ingest -->|"Vertex Embeddings"| ADB[("AlloyDB ScaNN Index")]
  Query["Portal Search API"] -->|"Hybrid Vector + FTS"| ADB
  ADB -->|"Top-20 Chunks"| Rerank["Vertex AI Ranking API"]
  Rerank -->|"Grounded Context"| Gen["Gemini Synthesis + Citations"]`,
    pocSpec: {
      templateRepo: "poc-template-hybrid-rag",
      defaultRepoName: "poc-alloydb-scann-rag",
      gcpServices: ["AlloyDB", "Cloud Run", "Eventarc", "Vertex AI"],
      estimatedDeployMinutes: 18,
      workflowFile: "deploy-poc.yml",
      terraformModule: "infra/hybrid-rag",
    },
  },
  {
    id: "cloud-run-gpu-gemma-vllm",
    title: "Scale-to-Zero Gemma 3 Inference with vLLM on Cloud Run GPUs",
    summary:
      "Serve open-weights Gemma 3 models on Cloud Run NVIDIA L4 GPUs with model weight streaming from Cloud Storage and automatic cold-start pooling.",
    architectNotes:
      "Mounts model shards from GCS FUSE with Direct VPC Egress and sets startup CPU boost to hit sub-15s cold starts. Exposes an OpenAI-compatible inference endpoint protected by IAM for cost-controlled batch evaluations.",
    primaryPattern: "Cloud Run",
    patterns: ["Cloud Run"],
    status: "Ready",
    feasibility: "High",
    estimatedDeployTime: "10 min",
    publishedAt: "2026-12-23",
    sourceName: "Cloud Run Serverless Blog",
    sourceUrl: "https://cloud.google.com/run/docs/configuring/services/gpu",
    geminiTier: "Flash",
    mermaidDiagram: `flowchart LR
  Client["Eval Harness / Portal"] -->|"IAM Bearer Token"| LB["Cloud Run L4 GPU Service"]
  subgraph Container["vLLM Runtime"]
    Router["OpenAI-Compat API"] --> Engine["Gemma 3 Tensor Engine"]
  end
  LB --> Container
  GCS[("GCS Model Bucket")] -->|"GCS FUSE Mount"| Engine`,
    pocSpec: {
      templateRepo: "poc-template-cloudrun-gpu",
      defaultRepoName: "poc-cloudrun-gemma3-vllm",
      gcpServices: ["Cloud Run GPU", "Cloud Storage", "Artifact Registry"],
      estimatedDeployMinutes: 10,
      workflowFile: "deploy-poc.yml",
      terraformModule: "infra/cloudrun-gpu",
    },
  },
  {
    id: "adk-episodic-memory-bank",
    title: "Long-Term Episodic Agent Memory Bank with Firestore Vector Search",
    summary:
      "Give ADK agents durable cross-session preferences, architectural decisions, and episodic recall backed by Vertex AI Memory Bank & Firestore.",
    architectNotes:
      "Separates short-term session state from distilled semantic memories. After each session closes, a background consolidation pass extracts reusable facts, embeds them, and stores scoped tenant memories with TTL policies.",
    primaryPattern: "Memory",
    patterns: ["Memory", "ADK", "RAG"],
    status: "New",
    feasibility: "Medium",
    estimatedDeployTime: "11 min",
    publishedAt: "2026-12-25",
    sourceName: "Vertex AI Agent Engine",
    sourceUrl: "https://cloud.google.com/vertex-ai/generative-ai/docs/agent-engine/overview",
    geminiTier: "Pro",
    mermaidDiagram: `flowchart TD
  Turn["User Conversation Turn"] --> Agent["ADK Reasoning Agent"]
  Agent <-->|"Session State"| Short["Active Session Store"]
  Agent -->|"Recall Query"| Mem[("Firestore Vector Memory Bank")]
  Mem -->|"Top-K Episodic Facts"| Agent
  Short -->|"Async Consolidation"| Distill["Memory Distiller (Gemini Flash)"]
  Distill -->|"Upsert + TTL"| Mem`,
    pocSpec: {
      templateRepo: "poc-template-agent-memory",
      defaultRepoName: "poc-adk-memory-bank",
      gcpServices: ["Firestore", "Vertex AI", "Cloud Run", "Pub/Sub"],
      estimatedDeployMinutes: 11,
      workflowFile: "deploy-poc.yml",
      terraformModule: "infra/agent-memory",
    },
  },
];
