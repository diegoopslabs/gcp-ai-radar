"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  GitBranch,
  Layers,
  Loader2,
  Lock,
  Radar,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MermaidDiagram } from "@/components/MermaidDiagram";
import { PortalNav } from "@/components/PortalNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { IapUser } from "@/types/radar";

interface DeepMindShowcaseProps {
  iapUser: IapUser;
  isAdmin: boolean;
  pendingCount: number;
}

const ARCHITECTURE_DIAGRAMS = [
  {
    id: "platform",
    label: "End-to-End Platform",
    subtitle:
      "Zero-Trust IAP ingress, Cloud Run microservices, Firestore persistence, and keyless GitHub Actions OIDC.",
    chart: `flowchart LR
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
  {
    id: "agents",
    label: "ADK Scout -> Architect",
    subtitle:
      "Dual-tier Gemini reasoning pipeline separating fast feed triage from deep system architecture synthesis.",
    chart: `sequenceDiagram
  autonumber
  participant Sched as Cloud Scheduler
  participant Scout as Scout Agent (Gemini Flash)
  participant Arch as Architect Agent (Gemini Pro)
  participant Store as Firestore (radar_cards)
  Sched->>Scout: Pub/Sub Daily Trigger (OIDC)
  Scout->>Scout: Fetch Google Cloud, AI & ADK RSS/Atom Feeds
  Scout->>Arch: Pass Top High-Signal PoC Candidates
  Arch->>Arch: Map Patterns (MCP, A2A, ADK, Memory, RAG)
  Arch->>Arch: Generate & Validate Mermaid.js Blueprint
  Arch->>Store: Upsert RadarCard + Terraform PoC Spec`,
  },
  {
    id: "access",
    label: "Access Approval Gate",
    subtitle:
      "Public discovery with explicit owner review before Identity-Aware Proxy grants entry to the live portal.",
    chart: `sequenceDiagram
  autonumber
  participant Visitor as External Visitor / Peer
  participant Showcase as Public DeepMind Showcase
  participant Queue as Approval Queue (GitHub / Firestore)
  participant Owner as Diego (Portal Owner)
  participant IAP as Google Cloud IAP
  Visitor->>Showcase: Explore Vision & Interactive Diagrams
  Visitor->>Queue: Submit Access Request (Status: Pending)
  Queue-->>Owner: Notify Owner for Explicit Review
  Owner->>Queue: Approve or Deny with Reviewer Note
  Owner->>IAP: Grant roles/iap.httpsResourceAccessor
  IAP-->>Visitor: Verified Access to gemini.kubedog.dev`,
  },
] as const;

export function DeepMindShowcase({
  iapUser,
  isAdmin,
  pendingCount,
}: DeepMindShowcaseProps) {
  const [activeDiagramId, setActiveDiagramId] = useState<string>("platform");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [githubHandle, setGithubHandle] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const activeDiagram =
    ARCHITECTURE_DIAGRAMS.find((item) => item.id === activeDiagramId) ??
    ARCHITECTURE_DIAGRAMS[0];

  const handleRequestSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setSubmittedId(null);

    try {
      const response = await fetch("/api/access-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          organization,
          githubHandle: githubHandle || undefined,
          reason,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        message?: string;
        request?: { id: string };
      };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.message ?? "Could not submit access request.");
      }

      setSubmittedId(payload.request?.id ?? "submitted");
      setFullName("");
      setEmail("");
      setOrganization("");
      setGithubHandle("");
      setReason("");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unexpected submission error.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--radar-border)] bg-[var(--radar-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--radar-blue)] text-white shadow-sm">
                <Radar className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight text-[var(--radar-text)]">
                GCP AI Radar
              </span>
            </Link>
          </div>

          <PortalNav pendingCount={pendingCount} isAdmin={isAdmin} />

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <span className="hidden items-center gap-1.5 rounded-full border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--radar-text-muted)] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--radar-blue-text)]" />
              {iapUser.email}
            </span>
          </div>
        </div>
      </header>

      <main>
        {/* DeepMind-inspired Luminous Hero */}
        <section className="deepmind-hero relative overflow-hidden border-b border-[var(--radar-border)]">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-[var(--radar-blue-border)] bg-[var(--radar-blue-tint)] px-3.5 py-1 text-xs font-semibold tracking-wide text-[var(--radar-blue-text)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Research-to-Production Agentic Engineering on Google Cloud
              </p>

              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-[var(--radar-text)] sm:text-5xl lg:text-6xl lg:leading-[1.08]">
                Turning Google AI breakthroughs into{" "}
                <span className="deepmind-gradient-text">
                  deployable cloud architectures
                </span>
                .
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--radar-text-muted)] sm:text-lg">
                GCP AI Radar continuously monitors Google AI releases, agentic
                protocols (MCP, A2A, ADK), and Cloud Run innovations — distilling
                each into verified Mermaid.js system blueprints and one-click
                Terraform + GitHub Actions proof-of-concept repositories.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--radar-blue)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--radar-blue-hover)]"
                >
                  Explore Live Blueprints
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#request-access"
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--radar-border-strong)] bg-[var(--radar-surface)] px-6 py-3 text-sm font-semibold text-[var(--radar-text)] transition-colors hover:bg-[var(--radar-surface-hover)]"
                >
                  <Lock className="h-4 w-4 text-[var(--radar-blue-text)]" />
                  Request Portal Access
                </a>
              </div>
            </div>

            {/* DeepMind-style Minimal Capability Grid */}
            <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  icon: Bot,
                  title: "Dual-Tier ADK Curation",
                  body: "Gemini Flash scouts high-signal announcements daily while Gemini Pro synthesizes architecture patterns and validated Mermaid blueprints.",
                },
                {
                  icon: GitBranch,
                  title: "One-Click GitHub PoCs",
                  body: "Every blueprint maps to a template repo under diegoopslabs/* with Terraform modules, poc-spec.json, and keyless OIDC workflows.",
                },
                {
                  icon: ShieldCheck,
                  title: "Zero-Trust by Default",
                  body: "Protected end-to-end by Identity-Aware Proxy (IAP), Workload Identity Federation, Secret Manager, and explicit owner approval.",
                },
              ].map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface)]/85 p-6 backdrop-blur-sm"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--radar-blue-tint)] text-[var(--radar-blue-text)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-base font-semibold text-[var(--radar-text)]">
                      {pillar.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--radar-text-muted)]">
                      {pillar.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive System Diagrams */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[var(--radar-blue-text)] uppercase">
                Interactive System Blueprints
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--radar-text)] sm:text-3xl">
                How GCP AI Radar works end-to-end
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Architecture diagram selector"
              className="flex flex-wrap items-center gap-2"
            >
              {ARCHITECTURE_DIAGRAMS.map((diagram) => {
                const selected = diagram.id === activeDiagram.id;
                return (
                  <button
                    key={diagram.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveDiagramId(diagram.id)}
                    className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-[var(--radar-blue)] bg-[var(--radar-blue)] text-white"
                        : "border-[var(--radar-border)] bg-[var(--radar-surface)] text-[var(--radar-text-muted)] hover:text-[var(--radar-text)]"
                    }`}
                  >
                    {diagram.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 max-w-2xl text-sm text-[var(--radar-text-muted)]">
            {activeDiagram.subtitle}
          </p>

          <div className="mt-6">
            <MermaidDiagram
              chart={activeDiagram.chart}
              title={activeDiagram.label}
            />
          </div>

          {/* Technology Stack Strip */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Frontend", value: "Next.js 15 + Tailwind v4" },
              { label: "Agent Runtime", value: "Google ADK (Python uv)" },
              { label: "Infrastructure", value: "Terraform + Cloud Run" },
              { label: "Security", value: "IAP + OIDC WIF (0 Keys)" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface)] px-4 py-3.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--radar-text-subtle)] uppercase">
                  <Cpu className="h-3.5 w-3.5 text-[var(--radar-blue-text)]" />
                  {item.label}
                </div>
                <p className="mt-1 text-sm font-semibold text-[var(--radar-text)]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Request Access Section (Explicit Owner Approval Required) */}
        <section
          id="request-access"
          className="border-t border-[var(--radar-border)] bg-[var(--radar-surface-subtle)]"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--radar-amber-border)] bg-[var(--radar-amber-tint)] px-3 py-1 text-xs font-semibold text-[var(--radar-amber-text)]">
                <Lock className="h-3.5 w-3.5" />
                Manual Owner Approval Required
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[var(--radar-text)] sm:text-3xl">
                Request access to GCP AI Radar
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--radar-text-muted)]">
                Access to{" "}
                <code className="rounded bg-[var(--radar-surface)] px-1.5 py-0.5 font-mono text-xs">
                  gemini.kubedog.dev
                </code>{" "}
                is gated behind Google Cloud Identity-Aware Proxy (IAP). Every
                request enters a pending queue and requires explicit review and
                approval from Diego before access is provisioned.
              </p>

              <div className="mt-6 space-y-3 text-xs text-[var(--radar-text-muted)]">
                <div className="flex items-start gap-2.5">
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[var(--radar-blue-text)]" />
                  <span>
                    Requests are logged in Firestore (`access_requests`) with
                    full audit timestamps and reviewer decisions.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--radar-green-text)]" />
                  <span>
                    Zero auto-provisioning: only authorized portal owners can
                    approve or deny requests in{" "}
                    <Link
                      href="/access"
                      className="font-semibold text-[var(--radar-blue-text)] hover:underline"
                    >
                      Access Approvals
                    </Link>
                    .
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form
                onSubmit={handleRequestSubmit}
                className="rounded-3xl border border-[var(--radar-border)] bg-[var(--radar-surface)] p-6 shadow-sm sm:p-8"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="req-name"
                      className="block text-xs font-semibold text-[var(--radar-text)]"
                    >
                      Full Name
                    </label>
                    <input
                      id="req-name"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Ada Lovelace"
                      className="radar-field mt-1.5 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-canvas)] px-3.5 py-2.5 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-email"
                      className="block text-xs font-semibold text-[var(--radar-text)]"
                    >
                      Google Account Email
                    </label>
                    <input
                      id="req-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@organization.dev"
                      className="radar-field mt-1.5 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-canvas)] px-3.5 py-2.5 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-org"
                      className="block text-xs font-semibold text-[var(--radar-text)]"
                    >
                      Team / Organization
                    </label>
                    <input
                      id="req-org"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="organization"
                      value={organization}
                      onChange={(event) => setOrganization(event.target.value)}
                      placeholder="AI Platform Engineering"
                      className="radar-field mt-1.5 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-canvas)] px-3.5 py-2.5 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-github"
                      className="block text-xs font-semibold text-[var(--radar-text)]"
                    >
                      GitHub Username{" "}
                      <span className="font-normal text-[var(--radar-text-subtle)]">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="req-github"
                      type="text"
                      value={githubHandle}
                      onChange={(event) => setGithubHandle(event.target.value)}
                      placeholder="octocat"
                      className="mt-1.5 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-canvas)] px-3.5 py-2.5 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label
                    htmlFor="req-reason"
                    className="block text-xs font-semibold text-[var(--radar-text)]"
                  >
                    Why do you want access?
                  </label>
                  <span
                    id="req-reason-hint"
                    className="mt-0.5 block text-[11px] text-[var(--radar-text-subtle)]"
                  >
                    Briefly share which Google AI patterns or PoCs you plan to
                    explore (minimum 10 characters).
                  </span>
                  <textarea
                    id="req-reason"
                    required
                    minLength={10}
                    rows={3}
                    aria-describedby="req-reason-hint"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Exploring ADK multi-agent orchestration and MCP Cloud Run blueprints..."
                    className="radar-field mt-1.5 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-canvas)] px-3.5 py-2.5 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                  />
                </div>

                {formError ? (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {formError}
                  </div>
                ) : null}

                {submittedId ? (
                  <div
                    role="status"
                    className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--radar-green-border)] bg-[var(--radar-green-tint)] px-4 py-3 text-xs text-[var(--radar-green-text)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        Request submitted ({submittedId}) — Pending Owner Approval
                      </p>
                      <p className="mt-0.5 opacity-90">
                        Your request has been added to Diego&apos;s approval
                        queue. Access will only be enabled after explicit
                        approval.
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-[var(--radar-text-subtle)]">
                    Requires explicit owner approval before IAP access is granted.
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--radar-blue)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--radar-blue-hover)] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Submit Access Request
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
