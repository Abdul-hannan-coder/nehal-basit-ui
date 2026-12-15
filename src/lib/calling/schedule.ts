import type { PktNow, PktSim, Prospect, ScheduleEval, TzKey } from "./types";

export const TIMEZONE_OPTIONS: { key: TzKey; label: string; codes: string[]; iana: string }[] = [
  { key: "Eastern", label: "Eastern", codes: ["E", "EST", "EDT", "EASTERN", "AMERICA/NEW_YORK"], iana: "America/New_York" },
  { key: "Central", label: "Central", codes: ["C", "CST", "CDT", "CENTRAL", "AMERICA/CHICAGO"], iana: "America/Chicago" },
  { key: "Mountain", label: "Mountain", codes: ["M", "MST", "MDT", "MOUNTAIN", "AMERICA/DENVER"], iana: "America/Denver" },
  { key: "Pacific", label: "Pacific", codes: ["P", "PST", "PDT", "PACIFIC", "AMERICA/LOS_ANGELES"], iana: "America/Los_Angeles" },
];

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DAY_SHORT_TO_INDEX: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

export function normalizeTimeZoneKey(rawTz: unknown): TzKey {
  const cleaned = String(rawTz ?? "").trim().toUpperCase();
  if (!cleaned) return "Eastern";
  for (const tz of TIMEZONE_OPTIONS) if (tz.codes.includes(cleaned)) return tz.key;
  if (cleaned.startsWith("E")) return "Eastern";
  if (cleaned.startsWith("C")) return "Central";
  if (cleaned.startsWith("M")) return "Mountain";
  if (cleaned.startsWith("P")) return "Pacific";
  return "Eastern";
}

export function getTzMeta(tzKey: TzKey) {
  return TIMEZONE_OPTIONS.find((t) => t.key === tzKey) ?? TIMEZONE_OPTIONS[0];
}

export function formatMinutes12h(mins: number): string {
  const norm = ((mins % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** Current time in PKT (UTC+5), or the simulated override. */
export function getEffectivePktNow(sim: PktSim, now: Date): PktNow {
  if (sim.enabled) {
    const idx = DAY_NAMES.indexOf(sim.dayName);
    const dayIndex = idx >= 0 ? idx : 0;
    const mins = Number.isFinite(sim.minutes) ? sim.minutes : 0;
    const hh = Math.floor(mins / 60);
    const mm = mins % 60;
    return {
      dayIndex,
      dayName: DAY_NAMES[dayIndex],
      minutesOfDay: mins,
      formatted: `${DAY_NAMES[dayIndex]} ${formatMinutes12h(mins)} (${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")})`,
    };
  }
  const pkt = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const dayIndex = pkt.getUTCDay();
  const minutesOfDay = pkt.getUTCHours() * 60 + pkt.getUTCMinutes();
  return { dayIndex, dayName: DAY_NAMES[dayIndex], minutesOfDay, formatted: `${DAY_NAMES[dayIndex]} ${formatMinutes12h(minutesOfDay)}` };
}

export function convertPktToLocalZone(pktDayIndex: number, pktMinutesOfDay: number, tzKey: TzKey) {
  const tzMeta = getTzMeta(tzKey);
  // Anchor on a known Sunday (2026-12-13) so the weekday arithmetic is exact.
  const baseSundayUtcMs = Date.UTC(2026, 11, 13, 0, 0, 0);
  const instant = baseSundayUtcMs + pktDayIndex * 86400000 + (pktMinutesOfDay - 5 * 60) * 60000;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tzMeta.iana,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(instant));

  let dayName = "Sunday";
  let hour = 0;
  let minute = 0;
  for (const p of parts) {
    if (p.type === "weekday") dayName = p.value;
    if (p.type === "hour") hour = parseInt(p.value, 10) % 24;
    if (p.type === "minute") minute = parseInt(p.value, 10);
  }
  const idx = DAY_NAMES.indexOf(dayName);
  const minutesOfDay = hour * 60 + minute;
  return {
    dayIndex: idx >= 0 ? idx : 0,
    dayName,
    minutesOfDay,
    formatted: `${dayName.slice(0, 3)} ${formatMinutes12h(minutesOfDay)}`,
  };
}

function parseTimeToMinutes(rawStr: string): number | null {
  const s = String(rawStr || "").trim().toUpperCase().replace(/\s+/g, "");
  const match = s.match(/^(\d{1,2})(?::(\d{2}))?(AM|PM)?$/);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3] || null;
  if (m < 0 || m > 59) return null;
  if (meridiem === "AM") {
    if (h === 12) h = 0;
  } else if (meridiem === "PM") {
    if (h !== 12) h += 12;
  }
  if (h < 0 || h > 24) return null;
  return h * 60 + m;
}

function expandDaySpec(specText: string): Set<number> {
  const days = new Set<number>();
  for (const part of String(specText || "").split(",")) {
    const trimmed = part.trim().toLowerCase();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [startRaw, endRaw] = trimmed.split("-").map((x) => x.trim());
      const startIdx = DAY_SHORT_TO_INDEX[startRaw];
      const endIdx = DAY_SHORT_TO_INDEX[endRaw];
      if (startIdx !== undefined && endIdx !== undefined) {
        let cur = startIdx;
        for (let guard = 0; guard < 8; guard++) {
          days.add(cur);
          if (cur === endIdx) break;
          cur = (cur + 1) % 7;
        }
      }
    } else {
      const idx = DAY_SHORT_TO_INDEX[trimmed];
      if (idx !== undefined) days.add(idx);
    }
  }
  return days;
}

export function evaluateScheduleForProspect(rec: Prospect, pkt: PktNow): ScheduleEval {
  const local = convertPktToLocalZone(pkt.dayIndex, pkt.minutesOfDay, rec.timeZone);
  const targetDayIdx = local.dayIndex;
  const targetMins = local.minutesOfDay;

  const satSunVal = String(rec.saturdaySunday || "").trim().toLowerCase();
  const fullHoursText = String(rec.openingHoursFull || "").trim();

  if (targetDayIdx === 0 && satSunVal.includes("closed")) {
    return { dayMatch: false, timeMatch: false, localSummary: local.formatted, reason: "Closed on Sunday" };
  }
  if (targetDayIdx === 6 && satSunVal.includes("closed")) {
    return { dayMatch: false, timeMatch: false, localSummary: local.formatted, reason: "Closed on Saturday (Sat/Sun Closed)" };
  }

  let matchedWindow: { openMins: number; closeMins: number; raw: string } | null = null;
  let explicitlyClosedOnDay = false;

  for (const seg of fullHoursText.split(";").map((s) => s.trim()).filter(Boolean)) {
    const colonIdx = seg.indexOf(":");
    if (colonIdx === -1) continue;
    const dayPart = seg.slice(0, colonIdx).trim();
    const hoursPart = seg.slice(colonIdx + 1).trim();
    if (!expandDaySpec(dayPart).has(targetDayIdx)) continue;

    if (/closed/i.test(hoursPart)) {
      explicitlyClosedOnDay = true;
      continue;
    }
    const rangeMatch = hoursPart.match(/(\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)\s*[-–—to]+\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)/i);
    if (rangeMatch) {
      const openMins = parseTimeToMinutes(rangeMatch[1]);
      let closeMins = parseTimeToMinutes(rangeMatch[2]);
      if (openMins !== null && closeMins !== null) {
        if (closeMins <= openMins) closeMins += 12 * 60;
        matchedWindow = { openMins, closeMins, raw: hoursPart };
        break;
      }
    }
  }

  if (targetDayIdx === 6 && satSunVal.includes("sat only") && !matchedWindow) {
    return { dayMatch: true, timeMatch: false, localSummary: local.formatted, reason: "Sat Only (no Saturday hours listed)" };
  }

  if (!matchedWindow || explicitlyClosedOnDay) {
    return { dayMatch: false, timeMatch: false, localSummary: local.formatted, reason: `Closed ${local.dayName.slice(0, 3)} (${local.formatted})` };
  }

  const within = targetMins >= matchedWindow.openMins && targetMins <= matchedWindow.closeMins;
  return {
    dayMatch: true,
    timeMatch: within,
    localSummary: local.formatted,
    reason: within ? `Open (${matchedWindow.raw}) • ${local.formatted}` : `Closed now (${matchedWindow.raw}) • ${local.formatted}`,
  };
}
