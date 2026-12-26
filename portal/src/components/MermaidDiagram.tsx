"use client";

import { useEffect, useId, useState } from "react";
import { Check, Code2, Copy, Network } from "lucide-react";
import {
  getResolvedColorScheme,
  THEME_CHANGE_EVENT,
} from "@/components/ThemeToggle";

interface MermaidDiagramProps {
  chart: string;
  title: string;
}

export function MermaidDiagram({ chart, title }: MermaidDiagramProps) {
  const uniqueId = useId().replace(/:/g, "");
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);
  const [themeRevision, setThemeRevision] = useState(0);

  useEffect(() => {
    const onThemeChange = () => setThemeRevision((rev) => rev + 1);
    window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      try {
        setRenderError(null);
        const mermaidModule = await import("mermaid");
        const mermaid = mermaidModule.default;
        const isDark = getResolvedColorScheme() === "dark";

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
          themeVariables: isDark
            ? {
                darkMode: true,
                background: "#162033",
                primaryColor: "#1e3a5f",
                primaryTextColor: "#f1f5f9",
                primaryBorderColor: "#60a5fa",
                lineColor: "#94a3b8",
                secondaryColor: "#1e293b",
                tertiaryColor: "#0f172a",
                edgeLabelBackground: "#1e293b",
                actorBkg: "#1e3a5f",
                actorBorder: "#60a5fa",
                actorTextColor: "#f1f5f9",
                signalColor: "#cbd5e1",
                signalTextColor: "#f1f5f9",
              }
            : {
                darkMode: false,
                background: "#f8fafd",
                primaryColor: "#e8f0fe",
                primaryTextColor: "#1f2937",
                primaryBorderColor: "#1a73e8",
                lineColor: "#5f6368",
                secondaryColor: "#ffffff",
                tertiaryColor: "#f1f5fb",
                edgeLabelBackground: "#ffffff",
                actorBkg: "#e8f0fe",
                actorBorder: "#1a73e8",
                actorTextColor: "#1f2937",
                signalColor: "#3c4043",
                signalTextColor: "#1f2937",
              },
        });

        const renderId = `mermaid-${uniqueId}-${themeRevision}`;
        const { svg } = await mermaid.render(renderId, chart);

        if (!cancelled) {
          setSvgMarkup(svg);
        }
      } catch (error) {
        if (!cancelled) {
          setRenderError(
            error instanceof Error
              ? error.message
              : "Failed to render Mermaid architecture diagram.",
          );
        }
      }
    }

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [chart, uniqueId, themeRevision]);

  const handleCopySource = async () => {
    try {
      await navigator.clipboard.writeText(chart);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--radar-border)] bg-[var(--radar-surface-subtle)]">
      <div className="flex items-center justify-between border-b border-[var(--radar-border)] px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--radar-text-muted)]">
          <Network className="h-3.5 w-3.5 text-[var(--radar-blue-text)]" />
          <span>Reference Architecture (Mermaid.js)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSource((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--radar-border)] bg-[var(--radar-surface)] px-2.5 py-1 text-xs font-medium text-[var(--radar-text-muted)] transition-colors hover:text-[var(--radar-text)]"
          >
            <Code2 className="h-3.5 w-3.5" />
            {showSource ? "Diagram" : "Source"}
          </button>
          <button
            type="button"
            onClick={handleCopySource}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--radar-border)] bg-[var(--radar-surface)] px-2.5 py-1 text-xs font-medium text-[var(--radar-text-muted)] transition-colors hover:text-[var(--radar-text)]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--radar-green-text)]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      {showSource ? (
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[var(--radar-text)]">
          <code>{chart}</code>
        </pre>
      ) : renderError ? (
        <div className="p-4 text-xs text-red-600 dark:text-red-400">
          <p className="font-medium">Diagram render error</p>
          <p className="mt-1 opacity-85">{renderError}</p>
        </div>
      ) : svgMarkup ? (
        <div
          className="mermaid-canvas overflow-x-auto p-4"
          role="img"
          aria-label={`Architecture diagram for ${title}`}
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div className="flex h-44 items-center justify-center text-xs text-[var(--radar-text-muted)]">
          Rendering architecture diagram...
        </div>
      )}
    </div>
  );
}
