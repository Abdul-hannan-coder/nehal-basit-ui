import { NextResponse, type NextRequest } from "next/server";
import { GHL_BASE, ghlConfig } from "@/lib/ghl";

// GET /api/ghl/slots?start=<utc ms>&end=<utc ms>
// Free start times on the configured GHL calendar, as UTC milliseconds.
export async function GET(req: NextRequest) {
  const start = Number(req.nextUrl.searchParams.get("start"));
  const end = Number(req.nextUrl.searchParams.get("end"));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 14 * 86_400_000) {
    return NextResponse.json({ error: "Invalid range" }, { status: 400 });
  }
  try {
    const { calendarId, headers } = ghlConfig();
    const url = `${GHL_BASE}/calendars/${calendarId}/free-slots?startDate=${Math.max(start, Date.now())}&endDate=${end}&timezone=UTC`;
    const [slotsRes, calRes] = await Promise.all([
      fetch(url, { headers, cache: "no-store" }),
      fetch(`${GHL_BASE}/calendars/${calendarId}`, { headers, cache: "no-store" }),
    ]);
    if (!slotsRes.ok) return NextResponse.json({ error: `GHL returned HTTP ${slotsRes.status}` }, { status: 502 });
    const data = (await slotsRes.json()) as Record<string, { slots?: string[] }>;
    const cal = calRes.ok ? ((await calRes.json()) as { calendar?: { name?: string; slotDuration?: number } }).calendar : undefined;

    const free: number[] = [];
    for (const value of Object.values(data)) {
      if (value && Array.isArray(value.slots)) for (const s of value.slots) free.push(Date.parse(s));
    }
    return NextResponse.json({
      calendarName: cal?.name ?? "GHL calendar",
      slotMinutes: cal?.slotDuration ?? 30,
      free: free.filter(Number.isFinite).sort((a, b) => a - b),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
