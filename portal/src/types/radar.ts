export type AgenticPattern =
  | "MCP"
  | "A2A"
  | "ADK"
  | "Cloud Run"
  | "RAG"
  | "Memory";

export type PocStatus = "Ready" | "New" | "In Progress";

export type FeasibilityLevel = "High" | "Medium" | "Experimental";

export interface PocSpec {
  templateRepo: string;
  defaultRepoName: string;
  gcpServices: string[];
  estimatedDeployMinutes: number;
  workflowFile: string;
  terraformModule: string;
}

export interface RadarCard {
  id: string;
  title: string;
  summary: string;
  architectNotes: string;
  primaryPattern: AgenticPattern;
  patterns: AgenticPattern[];
  status: PocStatus;
  feasibility: FeasibilityLevel;
  estimatedDeployTime: string;
  publishedAt: string;
  sourceName: string;
  sourceUrl: string;
  geminiTier: "Flash" | "Pro";
  mermaidDiagram: string;
  pocSpec: PocSpec;
  deployedRepoUrl?: string;
}

export interface IapUser {
  email: string;
  subject: string;
  isDevBypass: boolean;
}

export interface TriggerPocRequest {
  cardId: string;
  repoName: string;
  targetRegion: string;
  makePrivate: boolean;
}

export interface TriggerPocResponse {
  ok: boolean;
  mode: "live" | "dry-run";
  repoFullName: string;
  repoUrl: string;
  workflowDispatched: boolean;
  triggeredBy: string;
  message: string;
}
