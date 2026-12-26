"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Radar,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { PortalNav } from "@/components/PortalNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { AccessRequest, AccessRequestStatus } from "@/types/access";
import type { IapUser } from "@/types/radar";

interface AccessApprovalsPanelProps {
  initialRequests: AccessRequest[];
  iapUser: IapUser;
  isAdmin: boolean;
}

function getStatusBadge(status: AccessRequestStatus): string {
  switch (status) {
    case "Approved":
      return "border-[var(--radar-green-border)] bg-[var(--radar-green-tint)] text-[var(--radar-green-text)]";
    case "Pending":
      return "border-[var(--radar-amber-border)] bg-[var(--radar-amber-tint)] text-[var(--radar-amber-text)]";
    case "Denied":
      return "border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300";
  }
}

export function AccessApprovalsPanel({
  initialRequests,
  iapUser,
  isAdmin,
}: AccessApprovalsPanelProps) {
  const [requests, setRequests] = useState<AccessRequest[]>(initialRequests);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const pendingCount = requests.filter((r) => r.status === "Pending").length;

  const handleDecision = async (
    requestId: string,
    decision: "Approved" | "Denied",
  ) => {
    setBusyId(requestId);
    setBannerError(null);

    try {
      const response = await fetch(`/api/access-requests/${requestId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: notesById[requestId] || undefined,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        message?: string;
        request?: AccessRequest;
      };

      if (!response.ok || !payload.ok || !payload.request) {
        throw new Error(payload.message ?? "Failed to update request status.");
      }

      setRequests((prev) =>
        prev.map((item) => (item.id === requestId ? payload.request! : item)),
      );
    } catch (error) {
      setBannerError(
        error instanceof Error ? error.message : "Failed to save decision.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const copyGrantCommand = async (req: AccessRequest) => {
    const cmd = `gcloud iap web add-iam-policy-binding --resource-type=backend-services --service=gcp-ai-radar-portal-backend --member="user:${req.email}" --role="roles/iap.httpsResourceAccessor"`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(req.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable.
    }
  };

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-[var(--radar-border)] bg-[var(--radar-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--radar-blue)] text-white shadow-sm">
              <Radar className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight text-[var(--radar-text)]">
              GCP AI Radar
            </span>
          </Link>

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

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface)] p-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--radar-blue-text)]">
              <UserCheck className="h-4 w-4" />
              Explicit Owner Approval Gate
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--radar-text)]">
              Access Approval Queue
            </h1>
            <p className="mt-1 text-sm text-[var(--radar-text-muted)]">
              Review incoming portal access requests, record approval decisions
              in Firestore, and copy the IAP IAM grant command for approved
              users.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="rounded-xl border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-4 py-2 text-center">
              <span className="block text-xl font-semibold text-[var(--radar-text)]">
                {pendingCount}
              </span>
              <span className="text-[11px] text-[var(--radar-text-muted)]">
                Pending
              </span>
            </div>
            <Link
              href="/overview#request-access"
              className="rounded-full border border-[var(--radar-border-strong)] bg-[var(--radar-surface)] px-4 py-2 text-xs font-semibold text-[var(--radar-text)] hover:bg-[var(--radar-surface-hover)]"
            >
              + New Request
            </Link>
          </div>
        </section>

        {!isAdmin ? (
          <section className="mt-6 rounded-2xl border border-[var(--radar-amber-border)] bg-[var(--radar-amber-tint)] p-6 text-sm text-[var(--radar-amber-text)]">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Owner permissions required</p>
                <p className="mt-1 opacity-90">
                  Signed in as <code>{iapUser.email}</code>. Only portal owners
                  configured in <code>ADMIN_EMAILS</code> can approve or deny
                  pending requests. You can submit a request from{" "}
                  <Link href="/overview#request-access" className="underline">
                    Vision &amp; Architecture
                  </Link>
                  .
                </p>
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-6 space-y-4">
            {bannerError ? (
              <div
                role="alert"
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300"
              >
                {bannerError}
              </div>
            ) : null}

            {requests.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--radar-border-strong)] bg-[var(--radar-surface)] p-12 text-center">
                <p className="text-sm font-semibold text-[var(--radar-text)]">
                  No access requests in Firestore yet.
                </p>
                <p className="mt-1 text-xs text-[var(--radar-text-muted)]">
                  Public requests from GitHub Pages also arrive in{" "}
                  <a
                    href="https://github.com/diegoopslabs/gcp-ai-radar/issues?q=is%3Aissue+label%3Aaccess-request"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[var(--radar-blue-text)] hover:underline"
                  >
                    GitHub Issues (access-request)
                  </a>
                  .
                </p>
              </div>
            ) : (
              requests.map((req) => {
                const isBusy = busyId === req.id;
                return (
                  <article
                    key={req.id}
                    className="rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface)] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-[var(--radar-text)]">
                            {req.fullName}
                          </h2>
                          <span className="font-mono text-xs text-[var(--radar-blue-text)]">
                            {req.email}
                          </span>
                          <span className="rounded-full border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--radar-text-muted)]">
                            {req.organization}
                          </span>
                          {req.githubHandle ? (
                            <span className="font-mono text-[11px] text-[var(--radar-text-subtle)]">
                              @{req.githubHandle}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--radar-text-muted)]">
                          {req.reason}
                        </p>
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[var(--radar-text-subtle)]">
                          <Clock className="h-3 w-3" />
                          Submitted {new Date(req.createdAt).toLocaleString()} ·
                          ID: {req.id}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getStatusBadge(req.status)}`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {req.status === "Pending" ? (
                      <div className="mt-4 flex flex-col gap-3 border-t border-[var(--radar-border)] pt-4 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={notesById[req.id] ?? ""}
                          onChange={(event) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [req.id]: event.target.value,
                            }))
                          }
                          placeholder="Optional approval/denial note..."
                          className="flex-1 rounded-xl border border-[var(--radar-border)] bg-[var(--radar-canvas)] px-3 py-2 text-xs text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDecision(req.id, "Approved")}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--radar-blue)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--radar-blue-hover)] disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve Access
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDecision(req.id, "Denied")}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--radar-border-strong)] bg-[var(--radar-surface)] px-4 py-2 text-xs font-semibold text-[var(--radar-text-muted)] hover:border-red-400 hover:text-red-600 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Deny
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--radar-border)] pt-3 text-xs text-[var(--radar-text-muted)]">
                        <div>
                          Reviewed by{" "}
                          <span className="font-mono font-medium text-[var(--radar-text)]">
                            {req.reviewedBy ?? "owner"}
                          </span>
                          {req.reviewNote ? ` — "${req.reviewNote}"` : ""}
                        </div>
                        {req.status === "Approved" ? (
                          <button
                            type="button"
                            onClick={() => copyGrantCommand(req)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--radar-text)] hover:border-[var(--radar-blue-border)]"
                          >
                            {copiedId === req.id ? (
                              <>
                                <Check className="h-3 w-3 text-[var(--radar-green-text)]" />
                                Copied IAP Grant CLI
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy IAP Grant CLI
                              </>
                            )}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>
        )}
      </main>
    </div>
  );
}
