"use client";

import { useRef, useState } from "react";
import { Alert, Button } from "@heroui/react";
import { CircleAlert, CircleCheck, Info, RefreshCw, TriangleAlert, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AppSwitch } from "@/components/app-switch";
import { Choice } from "@/components/choice";
import { Dot, Panel, PanelHead } from "@/components/kit";
import { cn } from "@/lib/utils";
import { DAY_NAMES, TIMEZONE_OPTIONS } from "@/lib/calling/schedule";
import { CLASS_KEYS, type ScheduleMode } from "@/lib/calling/types";
import type { Calling, StatusVariant } from "./use-calling";

const STATUS: Record<StatusVariant, { status: "accent" | "success" | "warning" | "danger"; icon: typeof Info }> = {
  info: { status: "accent", icon: Info },
  success: { status: "success", icon: CircleCheck },
  warn: { status: "warning", icon: TriangleAlert },
  error: { status: "danger", icon: CircleAlert },
};

function FilterCell({
  label,
  title,
  enabled,
  onEnabled,
  children,
  className,
}: {
  label: string;
  title: string;
  enabled: boolean;
  onEnabled: (v: boolean) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="label-mono">{label}</div>
          <h3 className="text-sm font-semibold tracking-[-0.01em]">{title}</h3>
        </div>
        <AppSwitch isSelected={enabled} onChange={onEnabled} ariaLabel={`Enable ${title} filter`} />
      </div>
      <div className={cn("flex flex-1 flex-col gap-3 transition-opacity duration-200", !enabled && "opacity-45")}>{children}</div>
    </div>
  );
}

function scheduleTone(day: boolean, time: boolean) {
  return day && time ? "success" : day ? "warning" : "neutral";
}

export function FiltersPanel({ c }: { c: Calling }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");
  const st = c.status ? STATUS[c.status.variant] : null;

  const simTime = `${String(Math.floor(c.sim.minutes / 60)).padStart(2, "0")}:${String(c.sim.minutes % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-5">
      {/* ---------------------------------------------------------------- data source */}
      <Panel>
        <PanelHead
          label="Data source"
          title={
            <>
              {c.sourceLabel} <span className="num font-normal text-muted">· {c.records.length} records</span>
            </>
          }
          description="Syncs live from the connected Google Sheet on open. Refresh any time, or override with a CSV URL, upload, or pasted rows."
          actions={
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) c.loadFromText(await file.text(), file.name);
                }}
              />
              <Button size="sm" variant="secondary" onPress={() => fileRef.current?.click()}>
                <Upload className="size-3.5" /> Upload CSV
              </Button>
              <Button size="sm" variant="secondary" onPress={() => setPasteOpen((o) => !o)}>
                Paste rows
              </Button>
              <Button size="sm" variant="tertiary" onPress={c.restoreDefault}>
                Restore default
              </Button>
            </>
          }
        />
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Label htmlFor="csv-url" className="sr-only">
              Published Google Sheets CSV URL
            </Label>
            <Input
              id="csv-url"
              type="url"
              value={c.csvUrl}
              onChange={(e) => c.setCsvUrl(e.target.value)}
              placeholder="Optional: custom CSV URL (leave blank to use the connected sheet)"
              className="h-9 flex-1 bg-card font-mono text-xs"
            />
            <Button size="md" variant="primary" onPress={() => c.fetchSheet()} isPending={c.fetching} className="shrink-0">
              <RefreshCw className={cn("size-3.5", c.fetching && "animate-spin")} />
              Refresh from sheet
            </Button>
          </div>

          {pasteOpen ? (
            <div className="space-y-2.5 border-t pt-3">
              <Label htmlFor="paste-rows" className="text-[13px] font-medium">
                Paste rows — first row is the header for CSV / TSV
              </Label>
              <Textarea
                id="paste-rows"
                rows={4}
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder="Refrence #,Primary Contact Name ,Class,Time Zone,Website Traffic,Saturday Sunday,Opening Hours Full…"
                className="bg-card font-mono text-xs"
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="tertiary" onPress={() => setPasted("")}>
                  Clear
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onPress={() => {
                    if (c.loadFromText(pasted, "Pasted rows")) setPasteOpen(false);
                  }}
                >
                  Load rows
                </Button>
              </div>
            </div>
          ) : null}

          {c.status && st ? (
            <Alert status={st.status}>
              <Alert.Indicator>
                <st.icon className="size-4" />
              </Alert.Indicator>
              <Alert.Content>
                <Alert.Description>{c.status.msg}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}
        </div>
      </Panel>

      {/* ---------------------------------------------------------------- filters */}
      <Panel className="overflow-hidden">
        <div className="grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-4 [&>*:nth-child(n+3)]:md:border-t xl:[&>*:nth-child(n+3)]:border-t-0">
          <FilterCell label="Filter 01" title="Time zone" enabled={c.marked.tz} onEnabled={(v) => c.setMark("tz", v)}>
            <p className="text-[13px] leading-snug text-muted">
              Matches the sheet code: <span className="font-mono text-foreground">E C M P</span>. Off means all four pass.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {TIMEZONE_OPTIONS.map((tz) => (
                <Choice key={tz.key} pressed={c.tzSel.includes(tz.key)} onPressedChange={() => c.toggleTz(tz.key)}>
                  {tz.label}
                </Choice>
              ))}
            </div>
          </FilterCell>

          <FilterCell label="Filter 02" title="Class" enabled={c.marked.class} onEnabled={(v) => c.setMark("class", v)}>
            <p className="text-[13px] leading-snug text-muted">Pick one or more. Off means Class 1–5 all pass.</p>
            <div className="flex flex-wrap gap-2">
              {CLASS_KEYS.map((k) => (
                <Choice key={k} pressed={c.classSel.includes(k)} onPressedChange={() => c.toggleClass(k)}>
                  {k}
                </Choice>
              ))}
            </div>
          </FilterCell>

          <FilterCell label="Filter 03" title="Website traffic" enabled={c.marked.traffic} onEnabled={(v) => c.setMark("traffic", v)}>
            <p className="text-[13px] leading-snug text-muted">
              Exactly <span className="num font-medium text-foreground">8,000</span> counts as less than 8k.
            </p>
            <div className="grid gap-2">
              <Choice pressed={c.traffic.lt8k} onPressedChange={() => c.toggleBucket("lt8k")} className="h-auto justify-start py-2 text-left">
                <span className="block">
                  <span className="block">Less than 8k</span>
                  <span className="num block text-[11px] font-normal opacity-75">≤ 8,000 visits</span>
                </span>
              </Choice>
              <Choice pressed={c.traffic.gt8k} onPressedChange={() => c.toggleBucket("gt8k")} className="h-auto justify-start py-2 text-left">
                <span className="block">
                  <span className="block">More than 8k</span>
                  <span className="num block text-[11px] font-normal opacity-75">&gt; 8,000 visits</span>
                </span>
              </Choice>
            </div>
          </FilterCell>

          <FilterCell label="Filter 04" title="Open now (PKT)" enabled={c.marked.schedule} onEnabled={(v) => c.setMark("schedule", v)}>
            <p className="text-[13px] leading-snug text-muted">
              Converts PKT (UTC+5) to each lead&apos;s zone, then checks the weekend rule and opening hours.
            </p>
            <ToggleGroup
              value={[c.schedMode]}
              onValueChange={(v) => v[0] && c.setSchedMode(v[0] as ScheduleMode)}
              variant="outline"
              spacing={0}
              className="grid w-full grid-cols-3"
              aria-label="Match mode"
            >
              {(
                [
                  ["both", "Day + time"],
                  ["day", "Day"],
                  ["time", "Time"],
                ] as const
              ).map(([v, label]) => (
                <ToggleGroupItem
                  key={v}
                  value={v}
                  className="h-8 text-[13px] data-[pressed]:bg-accent/10 data-[pressed]:font-semibold data-[pressed]:text-accent"
                >
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <div className="mt-auto space-y-2.5 rounded-lg border bg-secondary/60 p-3">
              <AppSwitch
                isSelected={c.sim.enabled}
                onChange={(v) => c.setSim({ ...c.sim, enabled: v })}
                label={<span className="text-[13px] font-medium">Test with a PKT day &amp; time</span>}
              />
              {c.sim.enabled ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label htmlFor="sim-day" className="label-mono">
                      Day
                    </label>
                    <Select value={c.sim.dayName} onValueChange={(v) => v && c.setSim({ ...c.sim, dayName: v })}>
                      <SelectTrigger id="sim-day" size="sm" className="w-full bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DAY_NAMES.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sim-time" className="label-mono">
                      Time (24h)
                    </label>
                    <Input
                      id="sim-time"
                      type="time"
                      value={simTime}
                      onChange={(e) => {
                        const [hh, mm] = (e.target.value || "00:00").split(":").map((n) => parseInt(n, 10) || 0);
                        c.setSim({ ...c.sim, minutes: hh * 60 + mm });
                      }}
                      className="num h-7 bg-card text-[13px]"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted">Using the live PKT clock.</p>
              )}
            </div>
          </FilterCell>
        </div>
      </Panel>

      {/* ---------------------------------------------------------------- queue */}
      <Panel className="overflow-hidden">
        <PanelHead
          label="Queue"
          title={
            <>
              <span className="num">{c.filtered.length}</span> matching prospect{c.filtered.length === 1 ? "" : "s"}
            </>
          }
          description="Select a row to open that prospect."
          actions={
            <>
              <Button size="sm" variant="tertiary" onPress={c.resetFilters}>
                Reset filters
              </Button>
              <Button size="sm" variant="primary" onPress={() => c.jumpTo(0)} isDisabled={!c.filtered.length}>
                Start calling →
              </Button>
            </>
          }
          className="pb-4"
        />
        <div className="border-t">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {["Ref", "Business", "Class", "Zone", "City", "Traffic", "PKT check"].map((h, i) => (
                  <TableHead key={h} className={cn("label-mono h-9 px-4 first:pl-5", i === 5 && "text-right")}>
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {c.filtered.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="h-24 text-center text-sm text-muted">
                    No records match the current filters.
                  </TableCell>
                </TableRow>
              ) : (
                c.filtered.map((rec, i) => {
                  const s = c.evals.get(rec.ref);
                  return (
                    <TableRow
                      key={rec.ref}
                      tabIndex={0}
                      onClick={() => c.jumpTo(i)}
                      onKeyDown={(e) => e.key === "Enter" && c.jumpTo(i)}
                      className="cursor-pointer focus-visible:bg-secondary focus-visible:outline-none"
                    >
                      <TableCell className="px-4 pl-5 font-mono text-[13px] font-semibold text-accent">{rec.ref}</TableCell>
                      <TableCell className="px-4 font-medium">{rec.businessName}</TableCell>
                      <TableCell className="px-4">
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {rec.className}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 text-muted">{rec.timeZone}</TableCell>
                      <TableCell className="px-4 text-muted">{rec.city}</TableCell>
                      <TableCell className="num px-4 text-right font-medium">{rec.trafficDisplay}</TableCell>
                      <TableCell className="px-4">
                        {s ? (
                          <span className="inline-flex items-center gap-2 text-[13px]">
                            <Dot tone={scheduleTone(s.dayMatch, s.timeMatch)} />
                            <span className="text-muted">{s.reason}</span>
                          </span>
                        ) : (
                          <span className="inline-block h-3 w-40 animate-pulse rounded bg-secondary" />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Panel>
    </div>
  );
}
