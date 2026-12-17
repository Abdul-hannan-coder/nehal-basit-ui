"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CLASS_META, DEFAULT_CLASS_SCRIPTS, DEFAULT_SHEET1_ROWS } from "@/lib/calling/defaults";
import { normalizeProspectRecord, parseSheetText, type RawRow } from "@/lib/calling/parse";
import { evaluateScheduleForProspect, getEffectivePktNow, TIMEZONE_OPTIONS } from "@/lib/calling/schedule";
import {
  CLASS_KEYS,
  type ClassKey,
  type PktSim,
  type Prospect,
  type ScheduleEval,
  type ScheduleMode,
  type ScriptAudience,
  type ScriptTrack,
  type ScriptVarKey,
  type ScriptVars,
  type ScriptsByClass,
  type TzKey,
} from "@/lib/calling/types";
import { useClock } from "./use-clock";

export type TabKey = "filters" | "card" | "script";
export type StatusVariant = "info" | "success" | "warn" | "error";

const ALL_TZ = TIMEZONE_OPTIONS.map((t) => t.key);
const DEFAULT_SOURCE = "Sheet1";
const SCRIPTS_KEY = "calling.scriptOverrides.v1";

function applyOverrides(base: ScriptsByClass, ov: Record<string, string>): ScriptsByClass {
  if (!Object.keys(ov).length) return base;
  const out = structuredClone(base);
  for (const aud of Object.values(out)) {
    for (const tracks of Object.values(aud)) {
      for (const cards of Object.values(tracks)) {
        for (const card of cards) if (card.id in ov) card.text = ov[card.id];
      }
    }
  }
  return out;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
/** Save locally right away; push to the shared sheet once typing pauses. */
function saveOverrides(ov: Record<string, string>) {
  try {
    localStorage.setItem(SCRIPTS_KEY, JSON.stringify(ov));
  } catch {}
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fetch("/api/scripts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrides: ov }),
    })
      .then((r) => {
        if (!r.ok) throw new Error();
      })
      .catch(() => toast.warning("Script saved on this browser only — couldn't reach the sheet."));
  }, 1200);
}

const normalizeAll = (rows: RawRow[]) => rows.map((r, i) => normalizeProspectRecord(r, i));

/** "Top in X: Clinic Name — ~6,700/mo (...)" -> "Clinic Name" */
function topPerformerName(bestArea: string): string {
  if (!bestArea || bestArea.startsWith("Not listed")) return "";
  const afterColon = bestArea.includes(":") ? bestArea.slice(bestArea.indexOf(":") + 1) : bestArea;
  return afterColon.split(/\s+[—–-]\s+/)[0].trim() || bestArea;
}

function deriveScriptVars(rec: Prospect | null): ScriptVars {
  const dm = rec && rec.decisionMaker !== "—" ? rec.decisionMaker : rec && rec.founder !== "—" ? rec.founder : "there";
  const city = rec && rec.city !== "—" ? rec.city : "your city";
  const hood = rec?.neighborhood.trim() ?? "";
  return {
    dm_name: rec ? dm : "",
    clinic_name: rec?.businessName ?? "",
    offer_name: rec ? (rec.offersList[0] ?? "your current offer") : "",
    treatment_name: rec ? (rec.treatmentsList[0] ?? "high-ticket treatments") : "",
    treatment_2: rec ? (rec.treatmentsList[1] ?? "laser treatments") : "",
    locality: rec ? hood || city : "",
    city_name: rec ? city : "",
    monthly_traffic: rec ? (rec.trafficDisplay !== "—" ? rec.trafficDisplay : "a few thousand") : "",
    top_performer: rec ? topPerformerName(rec.bestArea) || `top local clinics in ${hood || city}` : "",
    callback_time: "2:00 PM",
    slot_2: "Tomorrow at 10:00 AM",
    sdr_name: "Basit Saeed",
    caller_origin: "Kalispell, Montana",
    channels: "SMS or Email",
  };
}

export function useCalling() {
  const nowMs = useClock();

  const [tab, setTab] = useState<TabKey>("filters");

  // ---- data ------------------------------------------------------------
  const [records, setRecords] = useState<Prospect[]>(() => normalizeAll(DEFAULT_SHEET1_ROWS));
  const [sourceLabel, setSourceLabel] = useState(DEFAULT_SOURCE);
  const [hoods, setHoods] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ msg: string; variant: StatusVariant } | null>(null);
  const [csvUrl, setCsvUrl] = useState("");
  const [fetching, setFetching] = useState(false);

  // ---- filters ---------------------------------------------------------
  const [marked, setMarked] = useState({ tz: true, class: true, traffic: true, schedule: false });
  const [tzSel, setTzSel] = useState<TzKey[]>(ALL_TZ);
  const [classSel, setClassSel] = useState<ClassKey[]>(CLASS_KEYS);
  const [traffic, setTraffic] = useState({ lt8k: true, gt8k: true });
  const [schedMode, setSchedMode] = useState<ScheduleMode>("both");
  const [sim, setSim] = useState<PktSim>({ enabled: false, dayName: "Sunday", minutes: 21 * 60 + 39 });

  // ---- navigation ------------------------------------------------------
  const [index, setIndex] = useState(0);
  const [outsideRef, setOutsideRef] = useState<string | null>(null);
  const [pendingOutsideRef, setPendingOutsideRef] = useState<string | null>(null);

  // ---- script ----------------------------------------------------------
  const [scriptAudience, setScriptAudience] = useState<ScriptAudience>("gatekeeper");
  const [scriptTrack, setScriptTrack] = useState<ScriptTrack>("offer");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const scripts: ScriptsByClass = useMemo(() => applyOverrides(DEFAULT_CLASS_SCRIPTS, overrides), [overrides]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [classOverride, setClassOverride] = useState<{ ref: string; cls: ClassKey } | null>(null);
  const [varOverrides, setVarOverrides] = useState<{ ref: string; values: Partial<ScriptVars> } | null>(null);

  // ---- derived ---------------------------------------------------------
  const pkt = useMemo(() => (nowMs === null ? null : getEffectivePktNow(sim, new Date(nowMs))), [nowMs, sim]);

  const withHoods = useMemo(
    () => records.map((r) => (r.ref in hoods ? { ...r, neighborhood: hoods[r.ref] } : r)),
    [records, hoods],
  );

  const evals = useMemo(() => {
    const m = new Map<string, ScheduleEval>();
    if (pkt) for (const r of withHoods) m.set(r.ref, evaluateScheduleForProspect(r, pkt));
    return m;
  }, [withHoods, pkt]);

  const filtered = useMemo(() => {
    return withHoods.filter((rec) => {
      if (marked.tz && !tzSel.includes(rec.timeZone)) return false;
      if (marked.class && !classSel.includes(rec.className)) return false;
      if (marked.traffic && rec.trafficNum !== null) {
        const ok = (traffic.lt8k && rec.trafficNum <= 8000) || (traffic.gt8k && rec.trafficNum > 8000);
        if (!ok) return false;
      }
      if (marked.schedule) {
        const s = evals.get(rec.ref);
        if (!s) return true;
        if (schedMode === "both" && !(s.dayMatch && s.timeMatch)) return false;
        if (schedMode === "day" && !s.dayMatch) return false;
        if (schedMode === "time" && !s.timeMatch) return false;
      }
      return true;
    });
  }, [withHoods, marked, tzSel, classSel, traffic, schedMode, evals]);

  const safeIndex = index < filtered.length ? index : 0;
  const active: Prospect | null = outsideRef
    ? (withHoods.find((r) => r.ref === outsideRef) ?? null)
    : (filtered[safeIndex] ?? null);

  const scriptClass: ClassKey =
    classOverride && classOverride.ref === active?.ref ? classOverride.cls : (active?.className ?? "Class 1");

  const scriptVars: ScriptVars = useMemo(() => {
    const base = deriveScriptVars(active);
    return varOverrides && varOverrides.ref === active?.ref ? { ...base, ...varOverrides.values } : base;
  }, [active, varOverrides]);

  const classMeta = CLASS_META;

  // ---- data actions ----------------------------------------------------
  const loadRows = useCallback((rows: RawRow[], label: string) => {
    setRecords(normalizeAll(rows));
    setSourceLabel(label);
    setHoods({});
    setOutsideRef(null);
    setPendingOutsideRef(null);
    setIndex(0);
    setVarOverrides(null);
    setClassOverride(null);
  }, []);

  const restoreDefault = useCallback(() => {
    loadRows(DEFAULT_SHEET1_ROWS, DEFAULT_SOURCE);
    setStatus({ msg: "Restored the 10 default records (A001–A010, 37 columns).", variant: "info" });
    toast("Default Sheet1 data restored.");
  }, [loadRows]);

  const loadFromText = useCallback(
    (text: string, label: string) => {
      try {
        const rows = parseSheetText(text);
        if (!rows.length) {
          setStatus({ msg: "No data rows found. Include a header row for CSV/TSV.", variant: "warn" });
          return false;
        }
        loadRows(rows, label);
        setStatus({ msg: `Loaded ${rows.length} rows from ${label}.`, variant: "success" });
        toast.success(`Loaded ${rows.length} rows from ${label}.`);
        return true;
      } catch (err) {
        setStatus({ msg: `Parse error: ${(err as Error).message}`, variant: "error" });
        return false;
      }
    },
    [loadRows],
  );

  /** Pull rows from the connected sheet (/api/sheet), or from a custom CSV URL if one is typed. */
  const fetchSheet = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = opts?.silent ?? false;
      let url = csvUrl.trim();
      const editMatch = url.match(/https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (editMatch && !url.includes("/pub?") && !url.includes("/export?")) {
        url = `https://docs.google.com/spreadsheets/d/${editMatch[1]}/export?format=csv`;
        setCsvUrl(url);
      }
      setFetching(true);
      try {
        let rows: RawRow[];
        let label = "Google Sheets";
        if (url) {
          const resp = await fetch(url, { cache: "no-store" });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const csv = await resp.text();
          if (/<!doctype html>|<html/i.test(csv)) {
            throw new Error("Received HTML instead of CSV. Publish the sheet to the web as CSV.");
          }
          rows = parseSheetText(csv);
        } else {
          const resp = await fetch("/api/sheet", { cache: "no-store" });
          const json = await resp.json();
          if (!resp.ok || json.error) throw new Error(json.error ?? `HTTP ${resp.status}`);
          rows = json.rows as RawRow[];
          label = json.source ?? label;
        }
        if (!rows.length) throw new Error("Sheet returned 0 data rows.");
        loadRows(rows, label);
        setStatus({ msg: `Synced ${rows.length} rows from ${label}.`, variant: "success" });
        if (!silent) toast.success(`Synced ${rows.length} rows from ${label}.`);
      } catch (err) {
        setStatus({
          msg: `Could not fetch the sheet (${(err as Error).message}). Current data kept — you can also upload or paste CSV.`,
          variant: "warn",
        });
        if (!silent) toast.warning("Sheet fetch failed; data kept intact.");
      } finally {
        setFetching(false);
      }
    },
    [csvUrl, loadRows],
  );

  // auto-load the connected sheet once when the Calling page opens
  const autoLoaded = useRef(false);
  useEffect(() => {
    if (autoLoaded.current) return;
    autoLoaded.current = true;
    void fetchSheet({ silent: true });
  }, [fetchSheet]);

  // ---- filter actions --------------------------------------------------
  const toggleTz = useCallback((key: TzKey) => {
    setTzSel((cur) => (cur.includes(key) ? (cur.length > 1 ? cur.filter((k) => k !== key) : cur) : [...cur, key]));
  }, []);
  const toggleClass = useCallback((key: ClassKey) => {
    setClassSel((cur) => (cur.includes(key) ? (cur.length > 1 ? cur.filter((k) => k !== key) : cur) : [...cur, key]));
  }, []);
  const toggleBucket = useCallback((key: "lt8k" | "gt8k") => {
    setTraffic((cur) => {
      const other = key === "lt8k" ? "gt8k" : "lt8k";
      if (cur[key] && !cur[other]) return cur; // keep at least one
      return { ...cur, [key]: !cur[key] };
    });
  }, []);
  const setMark = useCallback((key: keyof typeof marked, value: boolean) => {
    setMarked((cur) => ({ ...cur, [key]: value }));
  }, []);
  const resetFilters = useCallback(() => {
    setMarked({ tz: true, class: true, traffic: true, schedule: false });
    setTzSel(ALL_TZ);
    setClassSel(CLASS_KEYS);
    setTraffic({ lt8k: true, gt8k: true });
    setSchedMode("both");
    toast("Filters reset.");
  }, []);

  // ---- prospect actions ------------------------------------------------
  const jumpTo = useCallback((i: number) => {
    setOutsideRef(null);
    setPendingOutsideRef(null);
    setIndex(i);
    setTab("card");
  }, []);

  const navigate = useCallback(
    (delta: number) => {
      if (!filtered.length) {
        toast.warning("No prospects in the current filtered queue.");
        return;
      }
      const len = filtered.length;
      setOutsideRef(null);
      setPendingOutsideRef(null);
      // functional update: rapid clicks / key repeat must each advance from the latest index
      setIndex((cur) => (((cur < len ? cur : 0) + delta + len) % len));
    },
    [filtered.length],
  );

  const lookupRef = useCallback(
    (raw: string) => {
      const q = raw.trim().toUpperCase();
      if (!q) {
        toast.warning("Enter a Ref# to look up.");
        return;
      }
      const qi = filtered.findIndex((r) => r.ref.toUpperCase() === q);
      if (qi >= 0) {
        setOutsideRef(null);
        setPendingOutsideRef(null);
        setIndex(qi);
        toast.success(`Jumped to Ref# ${q} in the active queue.`);
        return;
      }
      const full = withHoods.find((r) => r.ref.toUpperCase() === q);
      if (full) setPendingOutsideRef(full.ref);
      else toast.error(`Ref# "${q}" was not found in the loaded records.`);
    },
    [filtered, withHoods],
  );

  const inspectOutside = useCallback(() => {
    if (pendingOutsideRef) setOutsideRef(pendingOutsideRef);
    setPendingOutsideRef(null);
  }, [pendingOutsideRef]);

  const setNeighborhood = useCallback(
    (value: string) => {
      if (!active) return;
      setHoods((cur) => ({ ...cur, [active.ref]: value }));
      // a typed neighborhood flows into {{locality}}, replacing any hand-edit (matches the HTML)
      setVarOverrides((cur) => {
        if (!cur || cur.ref !== active.ref || !("locality" in cur.values)) return cur;
        const { locality, ...rest } = cur.values;
        void locality;
        return { ref: cur.ref, values: rest };
      });
    },
    [active],
  );

  // ---- script actions --------------------------------------------------
  const setVar = useCallback(
    (key: ScriptVarKey, value: string) => {
      if (!active) return;
      setVarOverrides((cur) => ({
        ref: active.ref,
        values: { ...(cur && cur.ref === active.ref ? cur.values : {}), [key]: value },
      }));
    },
    [active],
  );
  const refill = useCallback(() => {
    if (!active) {
      toast.warning("No active prospect selected.");
      return;
    }
    setVarOverrides(null);
    setClassOverride(null);
    toast.success(`Re-filled variables from Ref# ${active.ref}.`);
  }, [active]);
  const selectClass = useCallback(
    (cls: ClassKey) => {
      if (!active) return;
      setClassOverride({ ref: active.ref, cls });
      setEditingId(null);
    },
    [active],
  );
  const changeScriptAudience = useCallback((a: ScriptAudience) => {
    setScriptAudience(a);
    setEditingId(null);
  }, []);
  const changeScriptTrack = useCallback((t: ScriptTrack) => {
    setScriptTrack(t);
    setEditingId(null);
  }, []);
  const updateCardText = useCallback((id: string, text: string) => {
    setOverrides((cur) => {
      const next = { ...cur, [id]: text };
      saveOverrides(next);
      return next;
    });
  }, []);

  // load saved script edits: this browser first (instant), then the shared copy from the sheet
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const local = localStorage.getItem(SCRIPTS_KEY);
        if (local) setOverrides(JSON.parse(local));
      } catch {}
    });
    fetch("/api/scripts", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.overrides && Object.keys(j.overrides).length) {
          setOverrides(j.overrides);
          try {
            localStorage.setItem(SCRIPTS_KEY, JSON.stringify(j.overrides));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  return {
    nowMs, tab, setTab,
    records: withHoods, sourceLabel, hoods, status, csvUrl, setCsvUrl, fetching,
    loadFromText, restoreDefault, fetchSheet, setStatus,
    marked, setMark, tzSel, classSel, traffic, schedMode, setSchedMode, sim, setSim,
    toggleTz, toggleClass, toggleBucket, resetFilters,
    pkt, evals, filtered, safeIndex, active, outsideRef, pendingOutsideRef, setPendingOutsideRef,
    jumpTo, navigate, lookupRef, inspectOutside, setNeighborhood,
    scriptAudience, changeScriptAudience, scriptTrack, changeScriptTrack, scripts, editingId, setEditingId, scriptClass, selectClass,
    scriptVars, setVar, refill, updateCardText, classMeta,
  };
}

export type Calling = ReturnType<typeof useCalling>;
