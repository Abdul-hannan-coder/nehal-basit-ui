"use client";

import { Fragment, useRef } from "react";
import { Button, Chip, Tabs } from "@heroui/react";
import { Check, Copy, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Choice } from "@/components/choice";
import { PhoneLink } from "@/components/phone-link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { KV, Panel, PanelHead } from "@/components/kit";
import { cn } from "@/lib/utils";
import {
  CLASS_KEYS,
  SCRIPT_VAR_KEYS,
  type ScriptAudience,
  type ScriptTrack,
  type ScriptVarKey,
  type ScriptVars,
} from "@/lib/calling/types";
import type { Calling } from "./use-calling";

const VAR_LABELS: Record<ScriptVarKey, string> = {
  dm_name: "Decision maker / founder",
  clinic_name: "Business / clinic name",
  offer_name: "Offer / membership name",
  treatment_name: "Treatment 1 (primary)",
  treatment_2: "Treatment 2 (secondary)",
  locality: "Locality / neighborhood",
  city_name: "City",
  monthly_traffic: "Monthly traffic [X]",
  top_performer: "Top performer name",
  callback_time: "Callback time / slot",
  slot_2: "Secondary slot",
  sdr_name: "Caller name",
  caller_origin: "Calling from",
  channels: "Channels",
};

const AUDIENCE_LABEL: Record<ScriptAudience, string> = {
  gatekeeper: "Gatekeeper script",
  dm: "Decision maker script",
  voicemail: "Voicemail",
};

const TRACK_LABEL: Record<ScriptTrack, string> = {
  offer: "Part 1: Offer script",
  treatment: "Part 2: Treatment script",
};

const TOKEN = /(\{\{\w+\}\})/g;

/** Renders a template with live variable pills — as React nodes, never injected HTML. */
function ScriptText({ text, vars }: { text: string; vars: ScriptVars }) {
  return (
    <>
      {text.split(TOKEN).map((part, i) => {
        const m = part.match(/^\{\{(\w+)\}\}$/);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        const key = m[1] as ScriptVarKey;
        if (!(key in vars)) return <Fragment key={i}>{part}</Fragment>;
        const val = vars[key].trim();
        return val ? (
          <span key={i} className="var-filled">
            {val}
          </span>
        ) : (
          <span key={i} className="var-missing">
            [{key}]
          </span>
        );
      })}
    </>
  );
}

function resolvePlain(text: string, vars: ScriptVars) {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (!(key in vars)) return match;
    return vars[key as ScriptVarKey].trim() || `[${key}]`;
  });
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ScriptPanel({ c }: { c: Calling }) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const rec = c.active;
  const cards = c.scripts[c.scriptClass][c.scriptAudience][c.scriptTrack];

  const insertToken = (id: string, key: ScriptVarKey, current: string) => {
    const ta = taRef.current;
    const token = `{{${key}}}`;
    const start = ta?.selectionStart ?? current.length;
    const end = ta?.selectionEnd ?? current.length;
    c.updateCardText(id, current.slice(0, start) + token + current.slice(end));
    requestAnimationFrame(() => {
      ta?.focus();
      const pos = start + token.length;
      ta?.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="space-y-4">
      {/* controls */}
      <Panel className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="label-mono">Script</div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
              {c.scriptClass} · <span className="font-normal text-muted">{c.classMeta[c.scriptClass].summary}</span>
            </h2>
            <p className="max-w-[65ch] text-[13px] leading-snug text-muted">{c.classMeta[c.scriptClass].description}</p>
          </div>

          <Tabs
            selectedKey={c.scriptAudience}
            onSelectionChange={(k) => c.changeScriptAudience(k as ScriptAudience)}
            variant="primary"
          >
            <Tabs.ListContainer>
              <Tabs.List aria-label="Who you are talking to">
                {(Object.keys(AUDIENCE_LABEL) as ScriptAudience[]).map((a) => (
                  <Tabs.Tab key={a} id={a}>
                    {AUDIENCE_LABEL[a]}
                    <Tabs.Indicator />
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs.ListContainer>
          </Tabs>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Script class">
            {CLASS_KEYS.map((k) => (
              <Choice key={k} pressed={c.scriptClass === k} onPressedChange={() => c.selectClass(k)}>
                {k}
                <span className="hidden font-normal opacity-75 lg:inline">· {c.classMeta[k].summary}</span>
              </Choice>
            ))}
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Script track">
            {(Object.keys(TRACK_LABEL) as ScriptTrack[]).map((t) => (
              <Choice key={t} pressed={c.scriptTrack === t} onPressedChange={() => c.changeScriptTrack(t)}>
                {TRACK_LABEL[t]}
              </Choice>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/60 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-secondary-foreground">
            Active: {c.scriptClass} · {AUDIENCE_LABEL[c.scriptAudience]} · {c.scriptTrack === "offer" ? "Offer track" : "Treatment track"}
          </span>
          <span className="text-muted">{c.classMeta[c.scriptClass].description}</span>
        </div>
      </Panel>

      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* ------------------------------------------------------------ steps */}
        <div className="space-y-3 lg:col-span-7">
          {cards.map((card) => {
            const editing = c.editingId === card.id;
            return (
              <article
                key={card.id}
                className={cn(
                  "rounded-xl border bg-card transition-colors duration-150",
                  editing && "border-accent ring-1 ring-accent/30",
                )}
              >
                <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Chip size="sm" variant="secondary" color={editing ? "accent" : "default"}>
                      {card.step}
                    </Chip>
                    <span className="text-xs text-muted">{card.tonality}</span>
                  </div>
                  {editing ? (
                    <Button size="sm" variant="primary" onPress={() => { c.setEditingId(null); toast.success("Script updated."); }}>
                      <Check className="size-3.5" /> Done
                    </Button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="tertiary"
                        onPress={async () => {
                          const ok = await copyText(resolvePlain(card.text, c.scriptVars));
                          if (ok) toast.success("Copied script line.");
                          else toast.warning("Unable to copy in this environment.");
                        }}
                      >
                        <Copy className="size-3.5" /> Copy
                      </Button>
                      <Button size="sm" variant="secondary" onPress={() => c.setEditingId(card.id)}>
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                    </div>
                  )}
                </header>

                {editing ? (
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap gap-1.5">
                      {SCRIPT_VAR_KEYS.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => insertToken(card.id, k, card.text)}
                          className="press rounded-md border bg-secondary px-2 py-1 font-mono text-[11px] font-medium hover:border-accent hover:text-accent"
                        >
                          + {k}
                        </button>
                      ))}
                    </div>
                    <Textarea
                      ref={taRef}
                      autoFocus
                      rows={3}
                      value={card.text}
                      onChange={(e) => c.updateCardText(card.id, e.target.value)}
                      aria-label={`Edit ${card.step}`}
                      className="bg-card text-[15px] leading-relaxed"
                    />
                  </div>
                ) : (
                  <p className="p-4 text-[17px] leading-[1.65] font-medium text-pretty max-sm:text-base">
                    <ScriptText text={card.text} vars={c.scriptVars} />
                  </p>
                )}
              </article>
            );
          })}
        </div>

        {/* ------------------------------------------------------------ side */}
        <aside className="space-y-4 lg:sticky lg:top-28 lg:col-span-5">
          <Panel>
            <PanelHead
              label="Associated data"
              title="Prospect"
              actions={
                <Button size="sm" variant="secondary" onPress={c.refill}>
                  ↺ Re-fill
                </Button>
              }
            />
            {rec ? (
              <div className="grid gap-x-4 gap-y-4 p-4 sm:grid-cols-2 sm:p-5">
                <KV label="Business">{rec.businessName}</KV>
                <KV label="Class · Ref#">
                  {rec.className} · <span className="font-mono">{rec.ref}</span>
                </KV>
                <KV label="Decision maker / founder">
                  {rec.decisionMaker} <span className="text-muted">/ {rec.founder}</span>
                </KV>
                <KV label="Primary phone">
                  <PhoneLink phone={rec.phone} showIcon={false} />
                </KV>
                <KV label="City · neighborhood · zone" className="sm:col-span-2">
                  {rec.city} · {rec.neighborhood.trim() || <span className="text-muted">Not entered yet</span>} · {rec.timeZone}
                </KV>
                <KV label="Treatments">
                  <ul className="list-inside list-disc space-y-0.5 font-normal">
                    {rec.treatmentsList.length ? rec.treatmentsList.map((t) => <li key={t}>{t}</li>) : <li>—</li>}
                  </ul>
                </KV>
                <KV label="Offers">
                  <ul className="list-inside list-disc space-y-0.5 font-normal">
                    {rec.offersList.length ? rec.offersList.map((o) => <li key={o}>{o}</li>) : <li>—</li>}
                  </ul>
                </KV>
                <KV label="SDR notes & best solution" className="sm:col-span-2" valueClassName="font-normal">
                  {rec.sdrNotes} <span className="text-muted">|</span> {rec.bestSolution}
                </KV>
              </div>
            ) : (
              <p className="p-5 text-sm text-muted">No active prospect. Pick one from the queue first.</p>
            )}
          </Panel>

          <Panel>
            <PanelHead label="Variables" title="Auto-filled, editable" />
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              {SCRIPT_VAR_KEYS.map((k) => (
                <div key={k} className="space-y-1.5">
                  <Label htmlFor={`sv-${k}`} className="text-xs font-medium">
                    {VAR_LABELS[k]}
                  </Label>
                  <Input
                    id={`sv-${k}`}
                    value={c.scriptVars[k]}
                    onChange={(e) => c.setVar(k, e.target.value)}
                    disabled={!rec}
                    className="h-8 bg-card text-[13px]"
                    autoComplete="off"
                  />
                </div>
              ))}
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
