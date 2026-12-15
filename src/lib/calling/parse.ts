import { normalizeTimeZoneKey } from "./schedule";
import type { ClassKey, Prospect } from "./types";

function parseDelimitedText(text: string, delimiter: string): Record<string, string>[] {
  const rows: string[][] = [];
  let curRow: string[] = [];
  let curCell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        curCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        curCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      curRow.push(curCell);
      curCell = "";
    } else if (ch === "\r" && next === "\n") {
      curRow.push(curCell);
      rows.push(curRow);
      curRow = [];
      curCell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      curRow.push(curCell);
      rows.push(curRow);
      curRow = [];
      curCell = "";
    } else {
      curCell += ch;
    }
  }
  if (curCell.length > 0 || curRow.length > 0) {
    curRow.push(curCell);
    rows.push(curRow);
  }

  const nonEmpty = rows.filter((r) => r.some((c) => String(c || "").trim() !== ""));
  if (nonEmpty.length < 2) return [];

  const headers = nonEmpty[0].map((h) => String(h || "").trim());
  return nonEmpty.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, c) => {
      obj[h || `Column_${c + 1}`] = row[c] !== undefined ? String(row[c]).trim() : "";
    });
    return obj;
  });
}

export type RawRow = Record<string, unknown>;

/** CSV, TSV or a JSON array/object. First CSV/TSV row = headers. */
export function parseSheetText(rawText: string): RawRow[] {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  }
  const firstLine = trimmed.split(/\r?\n/)[0] || "";
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  return parseDelimitedText(trimmed, tabCount > commaCount ? "\t" : ",");
}

function parseTrafficNumber(raw: string): number | null {
  const str = String(raw || "").trim().toLowerCase();
  if (!str) return null;
  const kMatch = str.match(/^([\d,]+(?:\.\d+)?)\s*k$/);
  if (kMatch) {
    const num = parseFloat(kMatch[1].replace(/,/g, ""));
    return Number.isFinite(num) ? Math.round(num * 1000) : null;
  }
  const cleaned = str.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const val = parseFloat(cleaned);
  return Number.isFinite(val) ? val : null;
}

function splitMultiItems(raw: string): string[] {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return [];
  if (/^no public membership/i.test(cleaned) || /^consultation-based pricing$/i.test(cleaned)) return [cleaned];
  return cleaned
    .split(/\s*(?:,|;|\||•|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function domainHost(rawUrl: string): string {
  const s = rawUrl.trim();
  if (!s || s === "—") return "";
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./i, "");
  } catch {
    return s.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  }
}

export function normalizeProspectRecord(rawObj: RawRow, idx: number): Prospect {
  const lowerMap: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawObj || {})) lowerMap[String(k).trim().toLowerCase()] = v;

  const pick = (...candidates: string[]): string => {
    for (const cand of candidates) {
      const val = lowerMap[cand.toLowerCase()];
      if (val !== undefined && String(val).trim() !== "") return String(val).trim();
    }
    return "";
  };

  const refNum = pick("refrence #", "reference #", "ref #", "ref#", "ref") || `R${String(idx + 1).padStart(3, "0")}`;
  const oppName = pick("opportunity name");
  const primaryContact = pick("primary contact name ", "primary contact name", "business name");
  const businessName =
    primaryContact || (oppName.includes("|") ? oppName.split("|").slice(1).join("|").trim() : oppName) || "Unnamed Prospect";

  const classMatch = pick("class").match(/([1-5])/);
  const className = (classMatch ? `Class ${classMatch[1]}` : "Class 1") as ClassKey;

  const trafficRaw = pick("website traffic", "web traffic", "traffic");
  const website = pick("website link", "website") || "—";
  const host = domainHost(website);
  const googleAdsSheet = pick("google ads link", "google ad library", "google ads library", "google ads transparency link");
  const metaAdsSheet = pick("meta ads library link", "facebook ads library link", "facebook ad library", "fb ads link", "meta ads link");

  return {
    ref: refNum,
    businessName,
    phone: pick("primary phone", "phone") || "—",
    className,
    website,
    trafficDisplay: trafficRaw || "—",
    trafficNum: parseTrafficNumber(trafficRaw),
    gmbReviews: pick("gmb reviews", "gmb review") || "—",
    gmbLink: pick("gmb link (main office)", "gmb link") || "—",
    treatmentsList: splitMultiItems(pick("primary treatment", "treatment")),
    offersList: splitMultiItems(pick("offer details", "offer")),
    offerAvailable: pick("offer available"),
    crm: pick("crm / emr / booking platform", "crm/emr", "booking platform") || "—",
    city: pick("city") || "—",
    timeZone: normalizeTimeZoneKey(pick("time zone", "timezone", "tz")),
    founder: pick("founder / owner name", "founder name", "founder") || "—",
    decisionMaker: pick("decision maker name", "decision name", "dm name") || "—",
    designation: pick("decision maker role", "decision role", "founder / owner title") || "—",
    stage: pick("stage") || "—",
    saturdaySunday: pick("saturday sunday", "sat/sun"),
    openingHoursFull: pick("opening hours full", "opening hours"),
    neighborhood: pick("neighbourhood", "neighborhood"),
    branchCount: pick("branch count") || "—",
    bounceRate: pick("bounce rate") || "—",
    bestSolution: pick("best solution to present") || "—",
    sdrNotes: pick("notes for sdr") || "—",
    bestArea:
      pick("best medspa in neighborhood", "best medspa in neighbourhood", "top performerer in neighbourhood/town", "top performer in neighbourhood/town", "best in area") ||
      "Not listed in sheet (blank)",
    bestTraffic: pick("top performerer traffic", "top performer traffic", "best web traffic"),
    bestInCity: pick("best medspa in city", "best in city") || "Not listed in sheet (blank)",
    opportunityName: oppName,
    trafficSource: pick("traffic data source", "traffic source"),
    pipeline: pick("pipeline"),
    state: pick("state"),
    postalCode: pick("postal code", "zip", "zip code"),
    founderTitle: pick("founder / owner title", "founder title"),
    dmEmail: pick("dm / owner direct email", "dm email", "direct email"),
    primaryEmail: pick("primary email", "email"),
    metaAdsLink: metaAdsSheet || `https://www.facebook.com/ads/library/?q=${encodeURIComponent(businessName)}`,
    metaAdsFromSheet: Boolean(metaAdsSheet),
    googleAdsLink:
      googleAdsSheet || `https://adstransparency.google.com/?region=US&q=${encodeURIComponent(host || businessName)}`,
    googleAdsFromSheet: Boolean(googleAdsSheet),
    coldCallOpener: pick("ready-to-use dm cold call opener", "cold call opener", "opener"),
    raw: Object.fromEntries(
      Object.entries(rawObj || {}).map(([k, v]) => [String(k).trim(), v === null || v === undefined ? "" : String(v).trim()]),
    ),
  };
}
