"use client";

import { useEffect } from "react";
import { Chip, Tabs } from "@heroui/react";
import { Dot } from "@/components/kit";
import { FiltersPanel } from "./filters-panel";
import { ProspectPanel } from "./prospect-panel";
import { ScriptPanel } from "./script-panel";
import { useCalling, type TabKey } from "./use-calling";

export function CallingWorkspace() {
  const c = useCalling();
  const { tab, navigate } = c;

  // Each tab is its own screen: start it at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  // ←/→ move through the queue on the Prospect tab (never while typing).
  useEffect(() => {
    if (tab !== "card") return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft") navigate(-1);
      if (e.key === "ArrowRight") navigate(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, navigate]);

  return (
    <>
      <div className="sticky top-12 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6">
          <Tabs selectedKey={c.tab} onSelectionChange={(k) => c.setTab(k as TabKey)} variant="secondary">
            <Tabs.ListContainer>
              <Tabs.List aria-label="Calling workflow">
                <Tabs.Tab id="filters">
                  <span className="num mr-1.5 font-mono text-[11px] text-muted">01</span>Filters
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id="card">
                  <span className="num mr-1.5 font-mono text-[11px] text-muted">02</span>Prospect
                  <Tabs.Indicator />
                </Tabs.Tab>
                <Tabs.Tab id="script">
                  <span className="num mr-1.5 font-mono text-[11px] text-muted">03</span>Script
                  <Tabs.Indicator />
                </Tabs.Tab>
              </Tabs.List>
            </Tabs.ListContainer>
          </Tabs>

          <div className="flex items-center gap-2 py-2 text-xs">
            <Chip size="sm" variant="secondary" color="success">
              <span className="num">
                Queue {c.filtered.length} / {c.records.length}
              </span>
            </Chip>
            <div className="flex items-center gap-2 rounded-full border bg-card px-3 py-1">
              <Dot tone={c.sim.enabled ? "warning" : "success"} className={c.sim.enabled ? "" : "animate-pulse"} />
              <span className="label-mono normal-case tracking-normal">PKT · UTC+5</span>
              {c.pkt ? <span className="num font-mono font-medium">{c.pkt.formatted}</span> : <span className="inline-block h-3 w-24 animate-pulse rounded bg-secondary" />}
              {c.sim.enabled ? (
                <Chip size="sm" variant="secondary" color="warning">
                  Test time
                </Chip>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {c.tab === "filters" ? <FiltersPanel c={c} /> : null}
        {c.tab === "card" ? <ProspectPanel c={c} /> : null}
        {c.tab === "script" ? <ScriptPanel c={c} /> : null}
      </main>
    </>
  );
}
