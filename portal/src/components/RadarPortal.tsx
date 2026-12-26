"use client";

import { useMemo, useState } from "react";
import { Radar, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { PocCard } from "@/components/PocCard";
import { PocDetailDrawer } from "@/components/PocDetailDrawer";
import { PortalNav } from "@/components/PortalNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AGENT_PATTERNS } from "@/data/sample-cards";
import type {
  AgenticPattern,
  IapUser,
  PocStatus,
  RadarCard,
} from "@/types/radar";

interface RadarPortalProps {
  initialCards: RadarCard[];
  iapUser: IapUser;
  isAdmin?: boolean;
  pendingCount?: number;
}

type PatternFilter = "All" | AgenticPattern;

export function RadarPortal({
  initialCards,
  iapUser,
  isAdmin = false,
  pendingCount = 0,
}: RadarPortalProps) {
  const [cards, setCards] = useState<RadarCard[]>(initialCards);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPattern, setSelectedPattern] = useState<PatternFilter>("All");
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const activeCard = useMemo(
    () => cards.find((card) => card.id === activeCardId) ?? null,
    [cards, activeCardId],
  );

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      const matchesPattern =
        selectedPattern === "All" || card.patterns.includes(selectedPattern);

      const matchesSearch =
        !q ||
        card.title.toLowerCase().includes(q) ||
        card.summary.toLowerCase().includes(q) ||
        card.architectNotes.toLowerCase().includes(q) ||
        card.patterns.some((p) => p.toLowerCase().includes(q)) ||
        card.pocSpec.gcpServices.some((svc) => svc.toLowerCase().includes(q));

      return matchesPattern && matchesSearch;
    });
  }, [cards, searchQuery, selectedPattern]);

  const statusCounts = useMemo(() => {
    return cards.reduce(
      (acc, card) => {
        acc[card.status] += 1;
        return acc;
      },
      { Ready: 0, New: 0, "In Progress": 0 } as Record<PocStatus, number>,
    );
  }, [cards]);

  const handleCardStatusChange = (
    cardId: string,
    status: PocStatus,
    deployedRepoUrl: string,
  ) => {
    setCards((prev) =>
      prev.map((item) =>
        item.id === cardId ? { ...item, status, deployedRepoUrl } : item,
      ),
    );
  };

  return (
    <div className="min-h-dvh">
      {/* Top App Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--radar-border)] bg-[var(--radar-surface)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--radar-blue)] text-white shadow-sm">
              <Radar className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-[var(--radar-text)]">
                  GCP AI Radar
                </span>
                <span className="rounded-full border border-[var(--radar-blue-border)] bg-[var(--radar-blue-tint)] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--radar-blue-text)] uppercase">
                  diegoopslabs
                </span>
              </div>
              <p className="text-xs text-[var(--radar-text-muted)]">
                Google AI &amp; Agentic Blueprints to GitHub PoCs
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="order-3 w-full md:order-2 md:max-w-md md:flex-1">
            <label className="relative block">
              <span className="sr-only">Search blueprints and GCP services</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--radar-text-subtle)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search MCP, A2A, ADK, Cloud Run, AlloyDB..."
                className="w-full rounded-full border border-[var(--radar-border)] bg-[var(--radar-canvas)] py-2 pr-9 pl-10 text-sm text-[var(--radar-text)] placeholder:text-[var(--radar-text-subtle)] focus:border-[var(--radar-blue)] focus:bg-[var(--radar-surface)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[var(--radar-text-subtle)] hover:text-[var(--radar-text)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </label>
          </div>

          {/* Right Controls: Nav + Theme Toggle + IAP Badge */}
          <div className="order-2 flex flex-wrap items-center gap-2.5 md:order-3">
            <PortalNav pendingCount={pendingCount} isAdmin={isAdmin} />
            <ThemeToggle />
            <div
              className="inline-flex items-center gap-2 rounded-full border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] py-1 pr-3 pl-2 text-xs"
              title={
                iapUser.isDevBypass
                  ? "Local development IAP bypass active"
                  : `Authenticated via Identity-Aware Proxy (${iapUser.subject})`
              }
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--radar-blue-tint)] text-[var(--radar-blue-text)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="max-w-[11rem] truncate font-medium text-[var(--radar-text)]">
                  {iapUser.email}
                </p>
                <p className="text-[10px] text-[var(--radar-text-subtle)]">
                  {iapUser.isDevBypass ? "IAP Dev Bypass" : "IAP Protected"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Pattern Filter Bar */}
        <div className="border-t border-[var(--radar-border)] bg-[var(--radar-surface)]/80">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8">
            <div
              role="group"
              aria-label="Filter blueprints by agentic pattern"
              className="flex items-center gap-2"
            >
              {(["All", ...AGENT_PATTERNS] as const).map((pattern) => {
                const isActive = selectedPattern === pattern;
                return (
                  <button
                    key={pattern}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedPattern(pattern)}
                    className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--radar-blue)] ${
                      isActive
                        ? "border-[var(--radar-blue)] bg-[var(--radar-blue)] text-white"
                        : "border-[var(--radar-border)] bg-[var(--radar-surface)] text-[var(--radar-text-muted)] hover:border-[var(--radar-border-strong)] hover:text-[var(--radar-text)]"
                    }`}
                  >
                    {pattern}
                  </button>
                );
              })}
            </div>

            <div className="hidden shrink-0 items-center gap-3 text-xs text-[var(--radar-text-muted)] lg:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {statusCounts.Ready} Ready
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#1A73E8]" />
                {statusCounts.New} New
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                {statusCounts["In Progress"]} In Progress
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* Intro Strip */}
        <section className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface)] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--radar-blue-text)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Curated by ADK Scout &amp; Architect Agents
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[var(--radar-text)]">
              Production-Ready Google AI &amp; GCP PoC Catalog
            </h1>
            <p className="mt-1 text-sm text-[var(--radar-text-muted)]">
              Select any radar card to inspect its Mermaid.js system
              architecture and trigger an automated GitHub + Terraform PoC under{" "}
              <code className="rounded bg-[var(--radar-surface-subtle)] px-1.5 py-0.5 font-mono text-xs">
                diegoopslabs/*
              </code>
              .
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
            <span className="rounded-xl border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)] px-3.5 py-2 text-center">
              <span className="block text-lg font-semibold leading-none text-[var(--radar-text)]">
                {filteredCards.length}
              </span>
              <span className="mt-1 block text-[11px] text-[var(--radar-text-muted)]">
                Showing
              </span>
            </span>
          </div>
        </section>

        {/* Responsive Card Grid */}
        {filteredCards.length > 0 ? (
          <section
            aria-label="Curated Google AI PoC blueprints"
            className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {filteredCards.map((card) => (
              <PocCard
                key={card.id}
                card={card}
                onSelect={(selected) => setActiveCardId(selected.id)}
              />
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-[var(--radar-border-strong)] bg-[var(--radar-surface)] px-6 py-14 text-center">
            <p className="text-sm font-medium text-[var(--radar-text)]">
              No blueprints match your current filter.
            </p>
            <p className="mt-1 text-xs text-[var(--radar-text-muted)]">
              Try clearing your search or selecting &ldquo;All&rdquo; patterns.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedPattern("All");
              }}
              className="mt-4 inline-flex cursor-pointer items-center rounded-full bg-[var(--radar-blue)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--radar-blue-hover)]"
            >
              Reset filters
            </button>
          </section>
        )}
      </main>

      {/* Slide-over Detail Drawer */}
      <PocDetailDrawer
        card={activeCard}
        iapUser={iapUser}
        onClose={() => setActiveCardId(null)}
        onCardStatusChange={handleCardStatusChange}
      />
    </div>
  );
}
