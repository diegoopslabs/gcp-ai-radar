"use client";

import { ArrowUpRight, Clock, Gauge, Sparkles } from "lucide-react";
import type { FeasibilityLevel, PocStatus, RadarCard } from "@/types/radar";

interface PocCardProps {
  card: RadarCard;
  onSelect: (card: RadarCard) => void;
}

function getStatusClasses(status: PocStatus): string {
  switch (status) {
    case "Ready":
      return "bg-[var(--radar-green-tint)] text-[var(--radar-green-text)] border-[var(--radar-green-border)]";
    case "New":
      return "bg-[var(--radar-blue-tint)] text-[var(--radar-blue-text)] border-[var(--radar-blue-border)]";
    case "In Progress":
      return "bg-[var(--radar-amber-tint)] text-[var(--radar-amber-text)] border-[var(--radar-amber-border)]";
  }
}

function getFeasibilityDot(level: FeasibilityLevel): string {
  switch (level) {
    case "High":
      return "bg-emerald-500";
    case "Medium":
      return "bg-amber-500";
    case "Experimental":
      return "bg-blue-500";
  }
}

export function PocCard({ card, onSelect }: PocCardProps) {
  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface)] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-[var(--radar-blue-border)] hover:shadow-[0_6px_20px_rgba(26,115,232,0.08)]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {card.patterns.map((pattern) => (
              <span
                key={pattern}
                className="inline-flex items-center rounded-full border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--radar-text-muted)]"
              >
                {pattern}
              </span>
            ))}
          </div>

          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusClasses(card.status)}`}
          >
            {card.status}
          </span>
        </div>

        <h2 className="mt-3.5 text-base font-semibold leading-snug tracking-tight text-[var(--radar-text)] group-hover:text-[var(--radar-blue-text)]">
          <button
            type="button"
            onClick={() => onSelect(card)}
            className="cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)]"
          >
            {card.title}
          </button>
        </h2>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--radar-text-muted)]">
          {card.summary}
        </p>
      </div>

      <div className="mt-5 border-t border-[var(--radar-border)] pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--radar-text-muted)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${getFeasibilityDot(card.feasibility)}`}
                aria-hidden="true"
              />
              <span>{card.feasibility} feasibility</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {card.estimatedDeployTime}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--radar-text-subtle)]">
            <Sparkles className="h-3 w-3 text-[var(--radar-blue-text)]" />
            Gemini {card.geminiTier}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="truncate text-[11px] text-[var(--radar-text-subtle)]">
            {card.sourceName} · {card.publishedAt}
          </span>
          <button
            type="button"
            onClick={() => onSelect(card)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--radar-blue-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--radar-blue-text)] transition-colors hover:bg-[var(--radar-blue)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)]"
          >
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            Inspect Blueprint
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
