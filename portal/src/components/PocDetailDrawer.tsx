"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  Layers,
  Loader2,
  Rocket,
  ShieldCheck,
  X,
} from "lucide-react";
import { MermaidDiagram } from "@/components/MermaidDiagram";
import type {
  IapUser,
  PocStatus,
  RadarCard,
  TriggerPocResponse,
} from "@/types/radar";

interface PocDetailDrawerProps {
  card: RadarCard | null;
  iapUser: IapUser;
  onClose: () => void;
  onCardStatusChange: (
    cardId: string,
    status: PocStatus,
    repoUrl: string,
  ) => void;
}

const GCP_REGIONS = [
  "us-central1",
  "us-east1",
  "europe-west1",
  "asia-northeast1",
];

let cachedCanTransitionDisplay: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedCanTransitionDisplay !== undefined) {
    return cachedCanTransitionDisplay;
  }
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedCanTransitionDisplay = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedCanTransitionDisplay;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

export function PocDetailDrawer({
  card,
  iapUser,
  onClose,
  onCardStatusChange,
}: PocDetailDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [repoName, setRepoName] = useState("");
  const [targetRegion, setTargetRegion] = useState("us-central1");
  const [makePrivate, setMakePrivate] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [triggerResult, setTriggerResult] = useState<TriggerPocResponse | null>(
    null,
  );
  const [triggerError, setTriggerError] = useState<string | null>(null);

  const closeWithAnimation = useCallback(async () => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open) return;

    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((anim) => anim.finished)),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    dialog.close();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (card) {
      setRepoName(card.pocSpec.defaultRepoName);
      setTargetRegion("us-central1");
      setMakePrivate(true);
      setTriggerResult(null);
      setTriggerError(null);

      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [card]);

  // Native cancel / close sync + Safari closedby fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    const handleCancel = (event: Event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        void closeWithAnimation();
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);

    // Fallback light-dismiss for browsers without HTMLDialogElement.closedBy
    let cleanupFallback: (() => void) | undefined;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const isOutside = (event: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event)) {
          void closeWithAnimation();
        }
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
      cleanupFallback?.();
    };
  }, [onClose, closeWithAnimation]);

  const handleTriggerPoc = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!card) return;

    setIsSubmitting(true);
    setTriggerError(null);
    setTriggerResult(null);

    try {
      const response = await fetch("/api/trigger-poc", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cardId: card.id,
          repoName,
          targetRegion,
          makePrivate,
        }),
      });

      const payload = (await response.json()) as Partial<TriggerPocResponse> & {
        message?: string;
      };

      if (!response.ok || !payload.ok) {
        throw new Error(
          payload.message ?? `Request failed with HTTP ${response.status}`,
        );
      }

      const typedResult = payload as TriggerPocResponse;
      setTriggerResult(typedResult);
      onCardStatusChange(card.id, "In Progress", typedResult.repoUrl);
    } catch (error) {
      setTriggerError(
        error instanceof Error
          ? error.message
          : "Failed to trigger PoC provisioning.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="poc-drawer-title"
      className="radar-drawer"
    >
      {card ? (
        <div className="flex h-full flex-col">
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[var(--radar-border)] px-6 py-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-[var(--radar-blue-border)] bg-[var(--radar-blue-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--radar-blue-text)]">
                  {card.primaryPattern}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--radar-text-muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Est. {card.estimatedDeployTime} deploy
                </span>
                <span className="text-xs text-[var(--radar-text-subtle)]">
                  · {card.feasibility} feasibility
                </span>
              </div>
              <h1
                id="poc-drawer-title"
                className="mt-2 text-lg font-semibold leading-snug text-[var(--radar-text)]"
              >
                {card.title}
              </h1>
            </div>

            <button
              type="button"
              autoFocus
              onClick={() => void closeWithAnimation()}
              aria-label="Close PoC details drawer"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--radar-border)] text-[var(--radar-text-muted)] transition-colors hover:bg-[var(--radar-surface-hover)] hover:text-[var(--radar-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Architecture Diagram */}
            <MermaidDiagram chart={card.mermaidDiagram} title={card.title} />

            {/* Architect Synthesis */}
            <section aria-labelledby="architect-notes-heading">
              <h2
                id="architect-notes-heading"
                className="text-xs font-semibold tracking-wider text-[var(--radar-text-subtle)] uppercase"
              >
                Architect Agent Synthesis
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--radar-text)]">
                {card.architectNotes}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {card.pocSpec.gcpServices.map((service) => (
                  <span
                    key={service}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--radar-text-muted)]"
                  >
                    <Layers className="h-3 w-3 text-[var(--radar-blue-text)]" />
                    {service}
                  </span>
                ))}
              </div>
              <a
                href={card.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--radar-blue-text)] hover:underline"
              >
                Source: {card.sourceName}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </section>

            {/* GitHub Provisioning Form */}
            <section
              aria-labelledby="provision-heading"
              className="rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="provision-heading"
                  className="flex items-center gap-2 text-sm font-semibold text-[var(--radar-text)]"
                >
                  <GitBranch className="h-4 w-4 text-[var(--radar-blue-text)]" />
                  Provision PoC Repository
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--radar-text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--radar-green-text)]" />
                  {iapUser.isDevBypass ? "IAP Local Dev" : "IAP Verified"}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-[var(--radar-text-muted)]">
                Generates{" "}
                <code className="rounded bg-[var(--radar-surface)] px-1.5 py-0.5 font-mono text-[11px]">
                  diegoopslabs/{repoName || card.pocSpec.defaultRepoName}
                </code>{" "}
                from template{" "}
                <code className="rounded bg-[var(--radar-surface)] px-1.5 py-0.5 font-mono text-[11px]">
                  {card.pocSpec.templateRepo}
                </code>
                , commits{" "}
                <code className="rounded bg-[var(--radar-surface)] px-1.5 py-0.5 font-mono text-[11px]">
                  poc-spec.json
                </code>
                , and dispatches{" "}
                <code className="rounded bg-[var(--radar-surface)] px-1.5 py-0.5 font-mono text-[11px]">
                  {card.pocSpec.workflowFile}
                </code>
                .
              </p>

              <form onSubmit={handleTriggerPoc} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-medium text-[var(--radar-text-muted)]">
                      Target Repository Name
                    </span>
                    <input
                      type="text"
                      required
                      value={repoName}
                      onChange={(event) => setRepoName(event.target.value)}
                      placeholder={card.pocSpec.defaultRepoName}
                      className="mt-1 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-surface)] px-3 py-2 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-[var(--radar-text-muted)]">
                      GCP Deploy Region
                    </span>
                    <select
                      value={targetRegion}
                      onChange={(event) => setTargetRegion(event.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--radar-border)] bg-[var(--radar-surface)] px-3 py-2 text-sm text-[var(--radar-text)] focus:border-[var(--radar-blue)] focus:outline-none"
                    >
                      {GCP_REGIONS.map((region) => (
                        <option key={region} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--radar-text-muted)]">
                  <input
                    type="checkbox"
                    checked={makePrivate}
                    onChange={(event) => setMakePrivate(event.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--radar-blue)]"
                  />
                  Create as private repository under{" "}
                  <span className="font-mono font-medium text-[var(--radar-text)]">
                    diegoopslabs
                  </span>
                </label>

                {triggerError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {triggerError}
                  </div>
                ) : null}

                {triggerResult ? (
                  <div
                    role="status"
                    className="rounded-xl border border-[var(--radar-green-border)] bg-[var(--radar-green-tint)] px-3.5 py-3 text-xs text-[var(--radar-green-text)]"
                  >
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="space-y-1">
                        <p className="font-semibold">
                          {triggerResult.mode === "dry-run"
                            ? "Dry-Run Provisioning Verified"
                            : "PoC Provisioned in GitHub"}
                        </p>
                        <p className="opacity-90">{triggerResult.message}</p>
                        <p className="font-mono text-[11px] opacity-85">
                          Authorized by: {triggerResult.triggeredBy}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-[var(--radar-text-subtle)]">
                    Terraform module:{" "}
                    <code className="font-mono">
                      {card.pocSpec.terraformModule}
                    </code>
                  </span>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--radar-blue)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--radar-blue-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)]"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Triggering PoC...
                      </>
                    ) : (
                      <>
                        <Rocket className="h-4 w-4" aria-hidden="true" />
                        Trigger PoC in GitHub
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
