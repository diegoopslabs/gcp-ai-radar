import type { RadarCard, TriggerPocResponse } from "@/types/radar";

const GITHUB_API_BASE = "https://api.github.com";

export interface ProvisionPocParams {
  card: RadarCard;
  repoName: string;
  targetRegion: string;
  makePrivate: boolean;
  triggeredBy: string;
}

function sanitizeRepoName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
}

/**
 * Provisions a new portfolio PoC repository from a template under diegoopslabs/*,
 * commits `poc-spec.json`, and dispatches the repository's GitHub Actions workflow.
 *
 * Uses GITHUB_TOKEN mounted from GCP Secret Manager in Cloud Run.
 * When running locally in NODE_ENV === "development" without a live token, returns
 * a deterministic dry-run preview response so UI flows can be verified safely.
 */
export async function provisionPocRepository(
  params: ProvisionPocParams,
): Promise<TriggerPocResponse> {
  const owner = process.env.GITHUB_OWNER ?? "diegoopslabs";
  const token = process.env.GITHUB_TOKEN;
  const repoName = sanitizeRepoName(params.repoName);

  if (!repoName) {
    throw new Error("Repository name must contain alphanumeric characters.");
  }

  const repoFullName = `${owner}/${repoName}`;
  const repoUrl = `https://github.com/${repoFullName}`;

  const isPlaceholderToken =
    !token || token.startsWith("ghp_replace_with_secret_manager");

  if (isPlaceholderToken) {
    if (process.env.NODE_ENV === "development") {
      return {
        ok: true,
        mode: "dry-run",
        repoFullName,
        repoUrl,
        workflowDispatched: true,
        triggeredBy: params.triggeredBy,
        message: `Local dry-run succeeded: would generate ${repoFullName} from ${owner}/${params.card.pocSpec.templateRepo}, commit poc-spec.json (${params.targetRegion}), and dispatch ${params.card.pocSpec.workflowFile}.`,
      };
    }
    throw new Error(
      "GITHUB_TOKEN is not configured from Secret Manager in production.",
    );
  }

  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  // 1. Instantiate repository from template
  const templateRepo = params.card.pocSpec.templateRepo;
  const generateRes = await fetch(
    `${GITHUB_API_BASE}/repos/${owner}/${templateRepo}/generate`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        owner,
        name: repoName,
        description: `GCP AI Radar PoC: ${params.card.title}`,
        private: params.makePrivate,
        include_all_branches: false,
      }),
    },
  );

  if (!generateRes.ok) {
    const errorBody = await generateRes.text();
    throw new Error(
      `GitHub template generation failed (${generateRes.status}): ${errorBody}`,
    );
  }

  // 2. Commit poc-spec.json to the new repository
  const pocSpecDocument = {
    cardId: params.card.id,
    title: params.card.title,
    primaryPattern: params.card.primaryPattern,
    patterns: params.card.patterns,
    targetRegion: params.targetRegion,
    gcpServices: params.card.pocSpec.gcpServices,
    terraformModule: params.card.pocSpec.terraformModule,
    triggeredBy: params.triggeredBy,
    triggeredAt: new Date().toISOString(),
  };

  const encodedSpec = Buffer.from(
    `${JSON.stringify(pocSpecDocument, null, 2)}\n`,
    "utf-8",
  ).toString("base64");

  const commitRes = await fetch(
    `${GITHUB_API_BASE}/repos/${owner}/${repoName}/contents/poc-spec.json`,
    {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `chore(radar): add poc-spec.json for ${params.card.id}`,
        content: encodedSpec,
      }),
    },
  );

  if (!commitRes.ok) {
    const errorBody = await commitRes.text();
    throw new Error(
      `Failed to commit poc-spec.json (${commitRes.status}): ${errorBody}`,
    );
  }

  // 3. Dispatch the PoC provisioning workflow
  const dispatchRes = await fetch(
    `${GITHUB_API_BASE}/repos/${owner}/${repoName}/actions/workflows/${params.card.pocSpec.workflowFile}/dispatches`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        ref: "main",
        inputs: {
          card_id: params.card.id,
          gcp_region: params.targetRegion,
          triggered_by: params.triggeredBy,
        },
      }),
    },
  );

  return {
    ok: true,
    mode: "live",
    repoFullName,
    repoUrl,
    workflowDispatched: dispatchRes.ok,
    triggeredBy: params.triggeredBy,
    message: dispatchRes.ok
      ? `Created ${repoFullName}, committed poc-spec.json, and dispatched ${params.card.pocSpec.workflowFile}.`
      : `Created ${repoFullName} and committed poc-spec.json; workflow dispatch returned HTTP ${dispatchRes.status}.`,
  };
}
