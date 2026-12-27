import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";

const STORAGE_KEY = "color-scheme";
const REPO_ISSUES_URL =
  "https://github.com/diegoopslabs/gcp-ai-radar/issues/new";

const DIAGRAMS = {
  ai_flow: {
    caption:
      "How AI powers GCP AI Radar end-to-end: Gemini Flash triages raw ecosystem feeds, Gemini Pro synthesizes validated blueprints, and humans approve every deployment behind IAP.",
    source: `flowchart TB
  subgraph Trigger["1. Autonomous Trigger"]
    Feeds["Google AI, Cloud & ADK Feeds"]
    Sched["Cloud Scheduler -> Pub/Sub OIDC"]
  end
  subgraph AI["2. Dual-Tier AI Reasoning (Google ADK)"]
    Scout["Scout Agent (Gemini Flash) — Fast Triage & Filtering"]
    Arch["Architect Agent (Gemini Pro) — Patterns & Mermaid Synthesis"]
    Check["Deterministic Tool — Schema & Mermaid Validation"]
    Scout -->|"Top 3-5 Signals"| Arch
    Arch --> Check
  end
  subgraph Gate["3. Zero-Trust Store & Human Execution"]
    FS[("Firestore Native")]
    IAP["Google Cloud IAP"]
    Portal["Portal (gemini.kubedog.dev) -> 1-Click GitHub PoC"]
  end
  Feeds --> Scout
  Sched --> Scout
  Check --> FS
  FS --> Portal
  IAP --> Portal`,
  },
  platform: {
    caption:
      "End-to-end Google Cloud topology: Cloud DNS and External HTTPS Load Balancer with Identity-Aware Proxy fronting the Cloud Run portal, backed by Firestore, Secret Manager, Pub/Sub, Cloud Scheduler, and keyless GitHub Actions OIDC.",
    source: `flowchart LR
  User["Authorized Engineer"] -->|"HTTPS / TLS 1.3"| DNS["Cloud DNS (gemini.kubedog.dev)"]
  DNS --> LB["External HTTPS LB + IAP"]
  LB -->|"Signed IAP JWT"| Portal["Cloud Run: Next.js Portal"]
  Portal -->|"Read Blueprints"| FS[("Firestore Native")]
  Portal -->|"Secret Mount"| SM["Secret Manager (GitHub PAT)"]
  Portal -->|"Template Generate + Dispatch"| GH["GitHub (diegoopslabs/*)"]
  Sched["Cloud Scheduler (Daily)"] -->|"Publish"| PS["Pub/Sub + DLQ"]
  PS -->|"OIDC Push"| Agents["Cloud Run: ADK Pipeline"]
  Agents -->|"Flash Triage + Pro Synthesis"| Vertex["Vertex AI Gemini"]
  Agents -->|"Upsert Cards + Mermaid"| FS`,
  },
  pipeline: {
    caption:
      "Dual-tier Google ADK SequentialAgent pipeline: Gemini Flash triages high-volume Google AI & Cloud feeds, then Gemini Pro synthesizes agentic patterns, validates Mermaid.js diagrams, and persists cards to Firestore.",
    source: `sequenceDiagram
  autonumber
  participant Sched as Cloud Scheduler
  participant Scout as Scout Agent (Gemini Flash)
  participant Arch as Architect Agent (Gemini Pro)
  participant Store as Firestore (radar_cards)
  Sched->>Scout: Pub/Sub Daily Trigger (OIDC)
  Scout->>Scout: Fetch Google Cloud, AI & ADK Feeds
  Scout->>Arch: Pass High-Signal PoC Candidates
  Arch->>Arch: Map Patterns (MCP, A2A, ADK, Memory, RAG)
  Arch->>Arch: Generate & Validate Mermaid Blueprint
  Arch->>Store: Upsert RadarCard + Terraform PoC Spec`,
  },
  approval: {
    caption:
      "Explicit owner-gated onboarding: external visitors explore this public showcase and submit a structured access request that enters pending-approval until Diego personally approves it and grants IAP access.",
    source: `sequenceDiagram
  autonumber
  participant Visitor as Requester
  participant Site as Public DeepMind Showcase
  participant Gate as GitHub Issue + Approval Workflow
  participant Owner as Diego (diegoopslabs)
  participant IAP as Google Cloud IAP
  Visitor->>Site: Explore Vision & Interactive Diagrams
  Visitor->>Gate: Submit Access Request (pending-approval)
  Gate-->>Owner: Notify Owner for Manual Review
  Owner->>Gate: Apply approved or denied Label
  Owner->>IAP: Grant roles/iap.httpsResourceAccessor
  IAP-->>Visitor: Verified Access to gemini.kubedog.dev`,
  },
};

let activeDiagramKey = "ai_flow";
let renderCounter = 0;
let showingSource = false;

function getResolvedScheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const content = meta?.getAttribute("content");
  if (content === "dark" || content === "light") {
    return content;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyMetaScheme(value) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute(
      "content",
      value === "light" || value === "dark" ? value : "dark light",
    );
  }
  void renderActiveDiagram();
}

function initThemeToggle() {
  const toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const current = getResolvedScheme();
    const target = current === "dark" ? "light" : "dark";
    const system = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";

    if (target === system) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore blocked storage
      }
      applyMetaScheme(null);
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Ignore blocked storage
      }
      applyMetaScheme(target);
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyMetaScheme(event.newValue);
    }
  });

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      void renderActiveDiagram();
    });
}

async function renderActiveDiagram() {
  const stage = document.getElementById("mermaid-stage");
  const sourcePre = document.getElementById("mermaid-source");
  const sourceCode = sourcePre?.querySelector("code");
  const captionEl = document.getElementById("diagram-caption");
  const entry = DIAGRAMS[activeDiagramKey];

  if (!stage || !entry) return;

  if (captionEl) captionEl.textContent = entry.caption;
  if (sourceCode) sourceCode.textContent = entry.source;

  const isDark = getResolvedScheme() === "dark";
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
    themeVariables: isDark
      ? {
          darkMode: true,
          background: "#10172a",
          primaryColor: "#172554",
          primaryTextColor: "#f8fafc",
          primaryBorderColor: "#60a5fa",
          lineColor: "#94a3b8",
          secondaryColor: "#1e293b",
          tertiaryColor: "#0f172a",
          edgeLabelBackground: "#10172a",
          actorBkg: "#172554",
          actorBorder: "#60a5fa",
          actorTextColor: "#f8fafc",
          signalColor: "#cbd5e1",
          signalTextColor: "#f8fafc",
        }
      : {
          darkMode: false,
          background: "#ffffff",
          primaryColor: "#e8f0fe",
          primaryTextColor: "#111827",
          primaryBorderColor: "#1a73e8",
          lineColor: "#475569",
          secondaryColor: "#f8fafd",
          tertiaryColor: "#eff4fb",
          edgeLabelBackground: "#ffffff",
          actorBkg: "#e8f0fe",
          actorBorder: "#1a73e8",
          actorTextColor: "#111827",
          signalColor: "#334155",
          signalTextColor: "#111827",
        },
  });

  try {
    renderCounter += 1;
    const { svg } = await mermaid.render(
      `radar-diagram-${activeDiagramKey}-${renderCounter}`,
      entry.source,
    );
    stage.innerHTML = svg;
  } catch (error) {
    stage.textContent =
      error instanceof Error
        ? `Diagram render error: ${error.message}`
        : "Unable to render diagram.";
  }
}

function initDiagramControls() {
  const tabs = document.querySelectorAll(".tab-btn");
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-diagram");
      if (!key || !(key in DIAGRAMS)) return;
      activeDiagramKey = key;
      tabs.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-selected", String(active));
      });
      void renderActiveDiagram();
    });
  });

  const toggleSourceBtn = document.getElementById("toggle-source");
  const stage = document.getElementById("mermaid-stage");
  const sourcePre = document.getElementById("mermaid-source");
  toggleSourceBtn?.addEventListener("click", () => {
    showingSource = !showingSource;
    if (stage) stage.hidden = showingSource;
    if (sourcePre) sourcePre.hidden = !showingSource;
    toggleSourceBtn.textContent = showingSource ? "View Diagram" : "View Source";
  });

  const copyBtn = document.getElementById("copy-diagram");
  copyBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(DIAGRAMS[activeDiagramKey].source);
      copyBtn.textContent = "Copied!";
      setTimeout(() => {
        copyBtn.textContent = "Copy Mermaid";
      }, 1600);
    } catch {
      // Clipboard unavailable
    }
  });
}

function initAccessForm() {
  const form = document.getElementById("access-request-form");
  const announcer = document.getElementById("a11y-announcer");
  const statusBox = document.getElementById("submission-status");
  const issueLink = document.getElementById("github-issue-link");
  const copySummaryBtn = document.getElementById("copy-request-btn");
  if (!form) return;

  const flagged = new WeakSet();
  let lastMarkdownSummary = "";

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.("input, textarea")) return;
    const invalid = CSS.supports("selector(:user-invalid)")
      ? el.matches(":user-invalid")
      : el.classList.contains("user-invalid-fallback");
    if (invalid) {
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
      if (announce && announcer && el.dataset.error) {
        const msg = document.getElementById(el.dataset.error)?.textContent?.trim();
        if (msg) announcer.textContent = msg;
      }
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
    }
  };

  form.querySelectorAll("input, textarea").forEach((el) => {
    el.setAttribute("aria-invalid", "false");
    el.addEventListener("blur", () => {
      if (!CSS.supports("selector(:user-invalid)")) {
        el.classList.toggle("user-invalid-fallback", !el.validity.valid);
      }
      syncAria(el, true);
    });
    el.addEventListener("input", () => {
      if (!CSS.supports("selector(:user-invalid)") && el.classList.contains("user-invalid-fallback")) {
        el.classList.toggle("user-invalid-fallback", !el.validity.valid);
      }
      syncAria(el, false);
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const controls = [...form.querySelectorAll("input, textarea")];
    let firstInvalid = null;

    for (const control of controls) {
      if (!control.checkValidity()) {
        control.classList.add("user-invalid-fallback");
        syncAria(control, false);
        if (!firstInvalid) firstInvalid = control;
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const data = new FormData(form);
    const fullName = String(data.get("fullName") || "").trim();
    const email = String(data.get("email") || "").trim();
    const organization = String(data.get("organization") || "").trim();
    const githubHandle = String(data.get("githubHandle") || "")
      .trim()
      .replace(/^@/, "");
    const reason = String(data.get("reason") || "").trim();

    const params = new URLSearchParams({
      template: "access-request.yml",
      labels: "access-request,pending-approval",
      title: `[Access Request] ${fullName} (${organization})`,
      full_name: fullName,
      google_email: email,
      organization,
      github_handle: githubHandle || "N/A",
      reason,
    });

    const targetUrl = `${REPO_ISSUES_URL}?${params.toString()}`;
    lastMarkdownSummary = [
      `### Portal Access Request (Pending Owner Approval)`,
      `- **Name**: ${fullName}`,
      `- **Google Email (IAP)**: ${email}`,
      `- **Organization / Role**: ${organization}`,
      `- **GitHub**: ${githubHandle ? `@${githubHandle}` : "N/A"}`,
      `- **Reason**: ${reason}`,
    ].join("\n");

    if (issueLink) issueLink.setAttribute("href", targetUrl);
    if (statusBox) statusBox.hidden = false;
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

  copySummaryBtn?.addEventListener("click", async () => {
    if (!lastMarkdownSummary) return;
    try {
      await navigator.clipboard.writeText(lastMarkdownSummary);
      copySummaryBtn.textContent = "Copied Summary!";
      setTimeout(() => {
        copySummaryBtn.textContent = "Copy Request Summary";
      }, 1600);
    } catch {
      // Clipboard unavailable
    }
  });
}

initThemeToggle();
initDiagramControls();
initAccessForm();
void renderActiveDiagram();
