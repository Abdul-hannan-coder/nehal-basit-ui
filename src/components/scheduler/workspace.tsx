"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Chip } from "@heroui/react";
import { CalendarCheck, CalendarPlus, ClipboardCopy, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useClock } from "@/components/calling/use-clock";
import { AppSwitch } from "@/components/app-switch";
import { Panel, PanelHead } from "@/components/kit";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CUSTOMER_TZ_META,
  CUSTOMER_TZ_ORDER,
  formatSlotSummary,
  generateTwoDaySlots,
  isoFromDate,
  type CustomerTz,
  type HalfFilter,
  type LoggedEntry,
  type Slot,
} from "@/lib/scheduler";
import { SlotButton } from "./slot-button";

const TZ_ITEMS = CUSTOMER_TZ_ORDER.map((v) => ({ value: v, label: CUSTOMER_TZ_META[v].label }));
const HALF_ITEMS: { value: HalfFilter; label: string }[] = [
  { value: "all", label: "Full window (9:15 AM – 4:30 PM)" },
  { value: "first", label: "1st half (9:15 AM – 12:40 PM)" },
  { value: "second", label: "2nd half (1:30 PM – 4:30 PM)" },
];

function ConversionRow({ label, children, accent }: { label: string; children: React.ReactNode; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2.5 last:border-b-0">
      <dt className="label-mono shrink-0">{label}</dt>
      <dd className={accent ? "num text-right text-sm font-semibold" : "num text-right text-sm font-medium"}>{children}</dd>
    </div>
  );
}

type GhlState =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; calendarName: string; slotMinutes: number; free: Set<number> };

export function SchedulerWorkspace() {
  const nowMs = useClock();

  const [customerTz, setCustomerTz] = useState<CustomerTz>("America/New_York");
  const [startDate, setStartDate] = useState<string | null>(null); // null = today
  const [halfFilter, setHalfFilter] = useState<HalfFilter>("all");
  const [showFiltered, setShowFiltered] = useState(false);
  const [allowMulti, setAllowMulti] = useState(true);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [entries, setEntries] = useState<LoggedEntry[]>([]);
  const [booking, setBooking] = useState({ name: "", phone: "", email: "" });
  const [submitting, setSubmitting] = useState(false);

  const today = nowMs === null ? null : isoFromDate(new Date(nowMs));
  const effectiveStart = startDate ?? today;
  const meta = CUSTOMER_TZ_META[customerTz];

  const baseDays = useMemo(
    () => (effectiveStart ? generateTwoDaySlots(customerTz, effectiveStart) : null),
    [customerTz, effectiveStart],
  );

  // Range of the two-day grid, used to ask GHL for free slots.
  const range = useMemo(() => {
    const all = baseDays?.flatMap((d) => d.slots.map((s) => s.utcMs)) ?? [];
    return all.length ? { start: Math.min(...all), end: Math.max(...all) + 3_600_000 } : null;
  }, [baseDays]);

  // GHL availability, keyed by request so stale responses are ignored and "loading" is derived.
  const [reloadTick, setReloadTick] = useState(0);
  const requestKey = range ? `${range.start}-${range.end}#${reloadTick}` : "";
  const [ghlResult, setGhlResult] = useState<{ key: string; state: GhlState } | null>(null);
  const ghl: GhlState = useMemo(
    () => (ghlResult && ghlResult.key === requestKey ? ghlResult.state : { status: "loading" }),
    [ghlResult, requestKey],
  );
  const loadGhl = useCallback(() => setReloadTick((t) => t + 1), []);

  useEffect(() => {
    if (!range) return;
    let cancelled = false;
    fetch(`/api/ghl/slots?start=${range.start}&end=${range.end}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || json.error) throw new Error(json.error ?? `HTTP ${res.status}`);
        return {
          status: "ready",
          calendarName: json.calendarName,
          slotMinutes: json.slotMinutes,
          free: new Set<number>(json.free),
        } satisfies GhlState;
      })
      .catch((err: Error) => ({ status: "error", error: err.message }) satisfies GhlState)
      .then((state) => {
        if (!cancelled) setGhlResult({ key: requestKey, state });
      });
    return () => {
      cancelled = true;
    };
  }, [range, requestKey]);

  // A slot is bookable only when it passes both windows AND is free on the GHL calendar.
  const days = useMemo(() => {
    if (!baseDays || ghl.status !== "ready") return baseDays;
    return baseDays.map((d) => ({
      ...d,
      slots: d.slots.map((s) => {
        if (!s.isDualValid || ghl.free.has(s.utcMs)) return s;
        return { ...s, isDualValid: false, filterReason: `Not free in ${ghl.calendarName}'s GHL calendar` };
      }),
    }));
  }, [baseDays, ghl]);

  const slotMap = useMemo(() => {
    const m = new Map<string, Slot>();
    days?.forEach((d) => d.slots.forEach((s) => m.set(s.id, s)));
    return m;
  }, [days]);

  const selected = selectedId ? (slotMap.get(selectedId) ?? null) : null;
  const selectedBlocked = selected ? blocked.includes(selected.id) : false;
  const selectedLogged = selected ? entries.filter((e) => e.id === selected.id).length : 0;
  const isFirstRec = meta.recommendedHalf === "first";

  const pickSlot = (slot: Slot) => {
    if (!slot.isDualValid) {
      toast("Slot is outside the customer (9:15 AM – 4:30 PM) or PKT (6:00 PM – 2:30 AM) window.");
      return;
    }
    setSelectedId(slot.id);
  };

  const addEntry = () => {
    if (!selected) return;
    if (selectedBlocked) {
      toast.error("This slot is blocked. Unblock it first to log an entry.");
      return;
    }
    if (!allowMulti && selectedLogged > 0) {
      toast('Enable "Allow multiple entries" to add another entry here.');
      return;
    }
    setEntries((cur) => [
      {
        id: selected.id,
        customerTz: selected.customerTz,
        customerDateStr: selected.customerDateStr,
        customerTimeStr: selected.customerTimeStr,
        easternTimeStr: selected.easternTimeStr,
        pakistanTimeStr: selected.pakistanTimeStr,
        label: label.trim(),
      },
      ...cur,
    ]);
    setLabel("");
    toast.success("Entry logged. The slot stays ready for more entries.");
  };

  const toggleBlock = () => {
    if (!selected) return;
    if (selectedBlocked) {
      setBlocked((cur) => cur.filter((id) => id !== selected.id));
      toast.success("Slot unblocked.");
    } else {
      setBlocked((cur) => [...cur, selected.id]);
      toast("Slot blocked.");
    }
  };

  const bookInGhl = async () => {
    if (!selected) return;
    if (!booking.name.trim()) {
      toast.warning("Add the prospect's name first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/ghl/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...booking,
          startMs: selected.utcMs,
          minutes: ghl.status === "ready" ? ghl.slotMinutes : 30,
          tz: selected.customerTz,
          notes: label,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error ?? `HTTP ${res.status}`);
      setEntries((cur) => [
        {
          id: selected.id,
          customerTz: selected.customerTz,
          customerDateStr: selected.customerDateStr,
          customerTimeStr: selected.customerTimeStr,
          easternTimeStr: selected.easternTimeStr,
          pakistanTimeStr: selected.pakistanTimeStr,
          label: `Booked in GHL · ${booking.name.trim()}${label.trim() ? ` · ${label.trim()}` : ""}`,
        },
        ...cur,
      ]);
      toast.success(`Booked ${booking.name.trim()} for ${selected.customerDateStr} at ${selected.customerTimeStr}.`);
      setBooking({ name: "", phone: "", email: "" });
      setLabel("");
      setSelectedId(null);
      loadGhl();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyDetails = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(formatSlotSummary(selected, label));
      toast.success("Slot details copied.");
    } catch {
      toast.error("Copy failed in this browser context.");
    }
  };

  const statusChip = !selected
    ? { text: "No slot selected", color: "default" as const }
    : selectedBlocked
      ? { text: "Slot blocked", color: "warning" as const }
      : selectedLogged > 0
        ? { text: `${selectedLogged} logged · ready`, color: "success" as const }
        : { text: "Slot selected", color: "accent" as const };

  return (
    <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
      {/* ------------------------------------------------------------ title + controls */}
      <Panel>
        <PanelHead
          label="15-min slots · 2-day window"
          title="Dual-window appointment scheduler"
          description="A slot is bookable only when it falls inside the customer window (9:15 AM – 4:30 PM) and the Pakistan window (6:00 PM – 2:30 AM PKT)."
          actions={
            <>
              <Chip size="sm" variant="secondary" color={ghl.status === "error" ? "danger" : ghl.status === "ready" ? "success" : "default"}>
                <CalendarCheck className="size-3.5" />
                {ghl.status === "loading"
                  ? "Loading GHL calendar…"
                  : ghl.status === "error"
                    ? "GHL calendar unavailable"
                    : `${ghl.calendarName} · GHL live`}
              </Chip>
              <Button size="sm" variant="tertiary" isIconOnly aria-label="Refresh GHL availability" onPress={loadGhl}>
                <RefreshCw className={ghl.status === "loading" ? "size-3.5 animate-spin" : "size-3.5"} />
              </Button>
              <Button
                size="sm"
                variant="primary"
                onPress={() => {
                  setSelectedId(null);
                  setLabel("");
                  toast("Ready for the next entry — select a slot.");
                }}
              >
                <CalendarPlus className="size-3.5" /> New entry
              </Button>
            </>
          }
        />

        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-1.5">
              <label htmlFor="cust-tz" className="label-mono">
                Customer time zone
              </label>
              <Select
                items={TZ_ITEMS}
                value={customerTz}
                onValueChange={(v) => {
                  if (!v) return;
                  setCustomerTz(v as CustomerTz);
                  setSelectedId(null);
                }}
              >
                <SelectTrigger id="cust-tz" className="h-9 w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TZ_ITEMS.map((i) => (
                    <SelectItem key={i.value} value={i.value}>
                      {i.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="start-date" className="label-mono">
                Start date (Eastern)
              </label>
              <Input
                id="start-date"
                type="date"
                value={effectiveStart ?? ""}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setStartDate(e.target.value);
                  setSelectedId(null);
                }}
                className="num h-9 bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="half-filter" className="label-mono">
                Customer window half
              </label>
              <Select items={HALF_ITEMS} value={halfFilter} onValueChange={(v) => v && setHalfFilter(v as HalfFilter)}>
                <SelectTrigger id="half-filter" className="h-9 w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HALF_ITEMS.map((i) => (
                    <SelectItem key={i.value} value={i.value}>
                      {i.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border bg-secondary/50 px-3.5 py-2">
              <div className="space-y-0.5">
                <div className="text-[13px] font-medium">Show filtered slots</div>
                <p className="text-xs text-muted">Reveal slots excluded by a window</p>
              </div>
              <AppSwitch isSelected={showFiltered} onChange={setShowFiltered} ariaLabel="Show filtered slots" />
            </div>
          </div>

          {ghl.status === "error" ? (
            <Alert status="danger">
              <Alert.Content>
                <Alert.Title>Couldn&apos;t load the GHL calendar</Alert.Title>
                <Alert.Description>
                  {ghl.error}. Slots below use the call windows only, so check availability in GHL before booking.
                </Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          <Alert status="accent">
            <Alert.Content>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip size="sm" variant="primary" color="accent">
                      {isFirstRec ? "1st half recommended" : "2nd half recommended"}
                    </Chip>
                    <Alert.Title>{meta.guidanceTitle}</Alert.Title>
                  </div>
                  <Alert.Description>{meta.guidanceText}</Alert.Description>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  isDisabled={halfFilter === meta.recommendedHalf}
                  onPress={() => setHalfFilter(meta.recommendedHalf)}
                >
                  Show {isFirstRec ? "1st half" : "2nd half"}
                </Button>
              </div>
            </Alert.Content>
          </Alert>
        </div>
      </Panel>

      {/* ------------------------------------------------------------ body */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {!days
            ? [0, 1].map((i) => <div key={i} className="h-64 animate-pulse rounded-xl border bg-secondary/40" />)
            : days.map((day) => {
                const validCount = day.slots.filter((s) => s.isDualValid).length;
                const visible = day.slots
                  .filter((s) => {
                    if (!s.isDualValid && !showFiltered) return false;
                    if (halfFilter === "first" && s.half !== "first") return false;
                    if (halfFilter === "second" && s.half !== "second") return false;
                    return true;
                  })
                  .sort((a, b) => {
                    if (halfFilter === "all" && a.isDualValid && b.isDualValid) {
                      const ar = a.half === meta.recommendedHalf ? 0 : 1;
                      const br = b.half === meta.recommendedHalf ? 0 : 1;
                      if (ar !== br) return ar - br;
                    }
                    return a.utcMs - b.utcMs;
                  });

                return (
                  <Panel key={day.dayIndex}>
                    <PanelHead
                      label={day.dayLabel}
                      title={day.easternDateLabel}
                      description="Eastern date · 15-minute intervals"
                      actions={
                        <Chip size="sm" variant="secondary" color={validCount ? "success" : "default"}>
                          <span className="num">{validCount} valid slots</span>
                        </Chip>
                      }
                    />
                    <div className="p-4 sm:p-5">
                      {visible.length === 0 ? (
                        <p className="rounded-lg border border-dashed bg-secondary/40 p-6 text-center text-sm text-muted">
                          No slots match the current filter for {day.easternDateLabel}. Try another half, another time zone, or show
                          filtered slots.
                        </p>
                      ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                          {visible.map((slot) => (
                            <SlotButton
                              key={slot.id}
                              slot={slot}
                              selected={selectedId === slot.id}
                              recommended={slot.isDualValid && slot.half === meta.recommendedHalf}
                              loggedCount={entries.filter((e) => e.id === slot.id).length}
                              blocked={blocked.includes(slot.id)}
                              singleLocked={!allowMulti && entries.some((e) => e.id === slot.id)}
                              onSelect={() => pickSlot(slot)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </Panel>
                );
              })}
        </div>

        {/* ---------------------------------------------------------- aside */}
        <aside className="lg:sticky lg:top-16 lg:col-span-4">
          <Panel className="overflow-hidden">
            <PanelHead
              label="Selected slot"
              title="Entry logger"
              actions={
                <Chip size="sm" variant="secondary" color={statusChip.color}>
                  {statusChip.text}
                </Chip>
              }
              className="pb-4"
            />

            <div className="space-y-4 border-t p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 rounded-lg border bg-secondary/50 px-3.5 py-2.5">
                <div className="space-y-0.5">
                  <div className="text-[13px] font-medium">Allow multiple entries per slot</div>
                  <p className="text-xs text-muted">Logged slots stay selectable</p>
                </div>
                <AppSwitch isSelected={allowMulti} onChange={setAllowMulti} ariaLabel="Allow multiple entries on the same slot" />
              </div>

              {!selected ? (
                <div className="rounded-lg border border-dashed p-5 text-center">
                  <div className="text-sm font-semibold">Select an available 15-minute slot</div>
                  <p className="mx-auto mt-1.5 max-w-[34ch] text-[13px] leading-snug text-muted">
                    Available slots sit inside both the customer window and the PKT window. Logged slots stay available unless blocked.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <dl className="rounded-lg border px-3.5">
                    <ConversionRow label="Customer zone">{selected.customerTzLabel}</ConversionRow>
                    <ConversionRow label="Appointment" accent>
                      <div>
                        {selected.customerDateStr} at {selected.customerTimeStr}
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-muted">{selected.halfLabel}</div>
                    </ConversionRow>
                    <ConversionRow label="Eastern">
                      {selected.easternDateStr} at {selected.easternTimeStr}
                    </ConversionRow>
                    <ConversionRow label="Pakistan">
                      {selected.pakistanDateStr} at {selected.pakistanTimeStr} PKT
                    </ConversionRow>
                  </dl>

                  <div className="space-y-1.5">
                    <label htmlFor="entry-label" className="label-mono">
                      Entry label / note (optional)
                    </label>
                    <Input
                      id="entry-label"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="e.g. Dr. Smith — confirm by SMS"
                      className="h-9 bg-card"
                      autoComplete="off"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" size="md" className="flex-1" onPress={addEntry}>
                      + Log entry
                    </Button>
                    <Button variant="secondary" size="md" onPress={toggleBlock}>
                      {selectedBlocked ? "Unblock" : "Block"}
                    </Button>
                    <Button
                      variant="tertiary"
                      size="md"
                      onPress={() => {
                        setSelectedId(null);
                        setLabel("");
                      }}
                    >
                      Clear
                    </Button>
                  </div>

                  <div className="space-y-3 rounded-lg border bg-secondary/40 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="label-mono">Book in GHL</div>
                      <span className="text-[11px] text-muted">
                        {ghl.status === "ready" ? `${ghl.calendarName} · ${ghl.slotMinutes} min` : "Basit calendar"}
                      </span>
                    </div>
                    <Input
                      aria-label="Prospect name"
                      placeholder="Prospect name *"
                      value={booking.name}
                      onChange={(e) => setBooking((b) => ({ ...b, name: e.target.value }))}
                      className="h-9 bg-card"
                      autoComplete="off"
                    />
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                      <Input
                        aria-label="Phone"
                        placeholder="Phone"
                        value={booking.phone}
                        onChange={(e) => setBooking((b) => ({ ...b, phone: e.target.value }))}
                        className="h-9 bg-card font-mono text-[13px]"
                        autoComplete="off"
                      />
                      <Input
                        aria-label="Email"
                        type="email"
                        placeholder="Email"
                        value={booking.email}
                        onChange={(e) => setBooking((b) => ({ ...b, email: e.target.value }))}
                        className="h-9 bg-card"
                        autoComplete="off"
                      />
                    </div>
                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      isDisabled={submitting || selectedBlocked || !selected.isDualValid}
                      onPress={bookInGhl}
                    >
                      <CalendarCheck className="size-4" /> {submitting ? "Booking…" : "Book appointment in GHL"}
                    </Button>
                    <p className="text-[11px] leading-snug text-muted">
                      Creates or updates the contact in GHL and books it on the calendar. The note above goes into the appointment.
                    </p>
                  </div>

                  <Button variant="secondary" size="md" fullWidth onPress={copyDetails}>
                    <ClipboardCopy className="size-4" /> Copy slot details
                  </Button>
                </div>
              )}

              {/* logged entries */}
              <div className="space-y-2.5 border-t pt-4">
                <div className="flex items-center justify-between">
                  <div className="label-mono">Logged entries · {entries.length}</div>
                  <Button
                    size="sm"
                    variant="tertiary"
                    isDisabled={entries.length === 0}
                    onPress={() => {
                      setEntries([]);
                      toast("All entries cleared.");
                    }}
                  >
                    Clear all
                  </Button>
                </div>

                {entries.length === 0 ? (
                  <p className="text-[13px] text-muted">No entries logged yet.</p>
                ) : (
                  <ScrollArea className="max-h-64">
                    <ul className="space-y-2 pr-3">
                      {entries.map((item, idx) => (
                        <li key={`${item.id}-${entries.length - idx}`} className="space-y-1 rounded-lg border bg-secondary/40 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="num text-[13px] font-semibold">
                              <span className="font-mono text-muted">#{entries.length - idx}</span> {item.customerTimeStr}{" "}
                              {CUSTOMER_TZ_META[item.customerTz].short}
                            </span>
                            <div className="flex items-center gap-1">
                              <span className="num font-mono text-[11px] font-medium text-success">{item.pakistanTimeStr} PKT</span>
                              <Button
                                isIconOnly
                                size="sm"
                                variant="tertiary"
                                aria-label={`Remove entry ${entries.length - idx}`}
                                onPress={() => {
                                  setEntries((cur) => cur.filter((_, i) => i !== idx));
                                  toast("Entry removed.");
                                }}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                          <div className="text-[11px] text-muted">
                            {item.customerDateStr} · ET {item.easternTimeStr}
                          </div>
                          {item.label ? <div className="rounded-md border bg-card px-2 py-1 text-xs font-medium">{item.label}</div> : null}
                        </li>
                      ))}
                    </ul>
                  </ScrollArea>
                )}
              </div>
            </div>
          </Panel>
        </aside>
      </div>
    </main>
  );
}
