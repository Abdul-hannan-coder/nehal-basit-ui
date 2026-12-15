import { parseSheetText, type RawRow } from "@/lib/calling/parse";

/**
 * Server-side proxy for the prospect sheet.
 *  1. SHEET_API_URL (+ optional SHEET_API_TOKEN) -> the Apps Script web app in apps-script/Code.gs
 *  2. otherwise -> CSV export of SHEET_ID (the sheet must be shared "anyone with the link can view")
 * Keeping this on the server hides the token and avoids browser CORS issues.
 */
const SHEET_ID = process.env.SHEET_ID ?? "1HeJ7SWJZaNzoSnDzqUDndWTDOY5aE03dfITMS8rFoDc";
const SHEET_GID = process.env.SHEET_GID ?? "0";

export async function GET() {
  try {
    const apiUrl = process.env.SHEET_API_URL;
    let rows: RawRow[];
    let source: string;

    if (apiUrl) {
      const url = new URL(apiUrl);
      if (process.env.SHEET_API_TOKEN) url.searchParams.set("token", process.env.SHEET_API_TOKEN);
      const resp = await fetch(url, { cache: "no-store", redirect: "follow" });
      if (!resp.ok) throw new Error(`Apps Script returned HTTP ${resp.status}`);
      const json = await resp.json();
      if (json?.error) throw new Error(String(json.error));
      rows = json.rows as RawRow[];
      source = "Google Sheets (Apps Script)";
    } else {
      const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${SHEET_GID}`;
      const resp = await fetch(url, { cache: "no-store" });
      if (!resp.ok) throw new Error(`Google returned HTTP ${resp.status}`);
      const csv = await resp.text();
      if (/<!doctype html>|<html/i.test(csv)) {
        throw new Error("Sheet is not public. Share it as 'Anyone with the link: Viewer' or set SHEET_API_URL.");
      }
      rows = parseSheetText(csv);
      source = "Google Sheets";
    }

    if (!Array.isArray(rows) || !rows.length) throw new Error("Sheet returned 0 data rows.");
    return Response.json({ rows, source, syncedAt: new Date().toISOString() });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
