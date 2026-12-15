export const PKT_TZ = "Asia/Karachi";
export const EASTERN_TZ = "America/New_York";

export type CustomerTz = "America/New_York" | "America/Chicago" | "America/Denver" | "America/Los_Angeles";
export type Half = "first" | "second";
export type HalfFilter = "all" | Half;

export const CUSTOMER_TZ_META: Record<
  CustomerTz,
  { label: string; short: string; recommendedHalf: Half; guidanceTitle: string; guidanceText: string }
> = {
  "America/New_York": {
    label: "Eastern Time (ET)",
    short: "ET",
    recommendedHalf: "first",
    guidanceTitle: "Maximize slots for Eastern: focus on the 1st half (9:15 AM – 12:40 PM)",
    guidanceText: "For Eastern and Central customers, 1st-half slots give the strongest overlap inside the 6:00 PM – 2:30 AM PKT call window.",
  },
  "America/Chicago": {
    label: "Central Time (CT)",
    short: "CT",
    recommendedHalf: "first",
    guidanceTitle: "Maximize slots for Central: focus on the 1st half (9:15 AM – 12:40 PM)",
    guidanceText: "For Eastern and Central customers, 1st-half slots maximize valid 15-minute call options within 6:00 PM – 2:30 AM PKT.",
  },
  "America/Denver": {
    label: "Mountain Time (MT)",
    short: "MT",
    recommendedHalf: "second",
    guidanceTitle: "Maximize slots for Mountain: focus on the 2nd half (1:30 PM – 4:30 PM)",
    guidanceText: "For Mountain and Pacific customers, 2nd-half slots align best with the 6:00 PM – 2:30 AM PKT call window.",
  },
  "America/Los_Angeles": {
    label: "Pacific Time (PT)",
    short: "PT",
    recommendedHalf: "second",
    guidanceTitle: "Maximize slots for Pacific: focus on the 2nd half (1:30 PM – 4:30 PM)",
    guidanceText: "For Mountain and Pacific customers, 2nd-half slots maximize valid 15-minute call options within 6:00 PM – 2:30 AM PKT.",
  },
};

export const CUSTOMER_TZ_ORDER = Object.keys(CUSTOMER_TZ_META) as CustomerTz[];

export interface Slot {
  id: string;
  dayIndex: number;
  utcMs: number;
  customerTz: CustomerTz;
  customerTzLabel: string;
  customerDateStr: string;
  customerTimeStr: string;
  easternDateStr: string;
  easternTimeStr: string;
  pakistanDateStr: string;
  pakistanTimeStr: string;
  half: Half | null;
  halfLabel: string;
  isDualValid: boolean;
  filterReason: string;
}

export interface SchedDay {
  dayIndex: number;
  dayLabel: string;
  easternDateLabel: string;
  slots: Slot[];
}

export interface LoggedEntry {
  id: string;
  customerTz: CustomerTz;
  customerDateStr: string;
  customerTimeStr: string;
  easternTimeStr: string;
  pakistanTimeStr: string;
  label: string;
}

export function isoFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getZonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) if (p.type !== "literal") map[p.type] = p.value;
  let hour = parseInt(map.hour, 10);
  if (hour === 24) hour = 0;
  return { year: parseInt(map.year, 10), month: parseInt(map.month, 10), day: parseInt(map.day, 10), hour, minute: parseInt(map.minute, 10) };
}

function zonedWallTimeToUtcDate(year: number, month: number, day: number, hour: number, minute: number, timeZone: string) {
  let utcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let i = 0; i < 3; i++) {
    const p = getZonedParts(new Date(utcMs), timeZone);
    const actual = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
    const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
    utcMs += desired - actual;
  }
  return new Date(utcMs);
}

export function formatZonedTime12h(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

function formatZonedDateShort(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric" }).format(date);
}

/**
 * Customer window: 9:15 AM – 4:30 PM.
 *   1st half 9:15 AM – 12:40 PM (+15m boundary adjustment up to 12:45 PM)
 *   2nd half 1:30 PM – 4:30 PM
 */
function evaluateCustomerWindow(hour: number, minute: number) {
  const mins = hour * 60 + minute;
  const firstStart = 9 * 60 + 15;
  const firstStrictEnd = 12 * 60 + 40;
  const firstAdjEnd = 12 * 60 + 45;
  const secondStart = 13 * 60 + 30;
  const secondEnd = 16 * 60 + 30;

  if (mins >= firstStart && mins <= firstAdjEnd) {
    return {
      valid: true,
      half: "first" as Half,
      halfLabel: mins <= firstStrictEnd ? "1st half (9:15 AM – 12:40 PM)" : "1st half (+15m adj. 12:45 PM)",
      reason: "",
    };
  }
  if (mins >= secondStart && mins <= secondEnd) {
    return { valid: true, half: "second" as Half, halfLabel: "2nd half (1:30 PM – 4:30 PM)", reason: "" };
  }
  return { valid: false, half: null, halfLabel: "Outside customer window", reason: "Outside customer window (9:15 AM – 4:30 PM)" };
}

/** Pakistan window: 6:00 PM through 2:30 AM next day. */
function evaluatePktWindow(utc: Date) {
  const pkt = getZonedParts(utc, PKT_TZ);
  const mins = pkt.hour * 60 + pkt.minute;
  if (mins >= 18 * 60 || mins <= 2 * 60 + 30) return { valid: true, reason: "" };
  return { valid: false, reason: `Outside PKT window (6:00 PM – 2:30 AM PKT; is ${formatZonedTime12h(utc, PKT_TZ)} PKT)` };
}

export function generateTwoDaySlots(customerTz: CustomerTz, startIso: string): SchedDay[] {
  const [baseY, baseM, baseD] = startIso.split("-").map((n) => parseInt(n, 10));

  return [0, 1].map((dayOffset) => {
    const anchor = new Date(Date.UTC(baseY, baseM - 1, baseD + dayOffset, 12, 0, 0));
    const et = getZonedParts(anchor, EASTERN_TZ);
    const slots: Slot[] = [];

    // 15-minute intervals across the Eastern day (8:00 AM – 7:30 PM ET)
    for (let m = 8 * 60; m <= 19 * 60 + 30; m += 15) {
      const etHour = Math.floor(m / 60);
      const etMin = m % 60;
      const utc = zonedWallTimeToUtcDate(et.year, et.month, et.day, etHour, etMin, EASTERN_TZ);
      const cust = getZonedParts(utc, customerTz);
      const custCheck = evaluateCustomerWindow(cust.hour, cust.minute);
      const pktCheck = evaluatePktWindow(utc);

      let filterReason = "";
      if (!custCheck.valid && !pktCheck.valid) filterReason = `${custCheck.reason} & ${pktCheck.reason}`;
      else if (!custCheck.valid) filterReason = custCheck.reason;
      else if (!pktCheck.valid) filterReason = pktCheck.reason;

      slots.push({
        id: `${et.year}-${et.month}-${et.day}_${etHour}:${etMin}`,
        dayIndex: dayOffset,
        utcMs: utc.getTime(),
        customerTz,
        customerTzLabel: CUSTOMER_TZ_META[customerTz].label,
        customerDateStr: formatZonedDateShort(utc, customerTz),
        customerTimeStr: formatZonedTime12h(utc, customerTz),
        easternDateStr: formatZonedDateShort(utc, EASTERN_TZ),
        easternTimeStr: formatZonedTime12h(utc, EASTERN_TZ),
        pakistanDateStr: formatZonedDateShort(utc, PKT_TZ),
        pakistanTimeStr: formatZonedTime12h(utc, PKT_TZ),
        half: custCheck.half,
        halfLabel: custCheck.halfLabel,
        isDualValid: custCheck.valid && pktCheck.valid,
        filterReason,
      });
    }
    slots.sort((a, b) => a.utcMs - b.utcMs);

    return {
      dayIndex: dayOffset,
      dayLabel: dayOffset === 0 ? "Day 1" : "Day 2",
      easternDateLabel: formatZonedDateShort(zonedWallTimeToUtcDate(et.year, et.month, et.day, 12, 0, EASTERN_TZ), EASTERN_TZ),
      slots,
    };
  });
}

export function formatSlotSummary(slot: Slot, label = ""): string {
  const lines = [
    `Customer Time Zone: ${slot.customerTzLabel}`,
    `Appointment Time (Customer TZ): ${slot.customerDateStr} at ${slot.customerTimeStr} (${slot.halfLabel})`,
    `Corresponding Eastern Time: ${slot.easternDateStr} at ${slot.easternTimeStr}`,
    `Corresponding Pakistan Time: ${slot.pakistanDateStr} at ${slot.pakistanTimeStr} PKT`,
  ];
  if (label.trim()) lines.push(`Entry Note: ${label.trim()}`);
  return lines.join("\n");
}
