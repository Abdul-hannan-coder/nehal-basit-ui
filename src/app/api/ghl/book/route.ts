import { NextResponse, type NextRequest } from "next/server";
import { GHL_BASE, ghlConfig } from "@/lib/ghl";

// POST /api/ghl/book  { name, phone, email?, startMs, minutes?, tz?, notes? }
// Upserts the contact, then books it on the configured GHL calendar.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim().slice(0, 120);
  const phone = String(body?.phone ?? "").trim().slice(0, 30);
  const email = String(body?.email ?? "").trim().slice(0, 200);
  const notes = String(body?.notes ?? "").trim().slice(0, 1000);
  const tz = String(body?.tz ?? "America/New_York");
  const minutes = Math.min(Math.max(Number(body?.minutes) || 30, 15), 120);
  const startMs = Number(body?.startMs);

  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 7 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Add a phone number or a valid email." }, { status: 400 });
  }
  if (!Number.isFinite(startMs) || startMs < Date.now()) {
    return NextResponse.json({ error: "Pick a future slot." }, { status: 400 });
  }

  try {
    const { locationId, calendarId, headers } = ghlConfig();
    const [firstName, ...rest] = name.split(/\s+/);
    const contactRes = await fetch(`${GHL_BASE}/contacts/upsert`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        locationId,
        firstName,
        lastName: rest.join(" "),
        name,
        ...(phone ? { phone } : {}),
        ...(email ? { email } : {}),
        timezone: tz,
        source: "SDR Console",
      }),
    });
    const contactData = await contactRes.json().catch(() => ({}));
    const contactId: string | undefined = contactData?.contact?.id;
    if (!contactRes.ok || !contactId) {
      return NextResponse.json({ error: contactData?.message ?? "Could not save the contact in GHL." }, { status: 502 });
    }

    const apptRes = await fetch(`${GHL_BASE}/calendars/events/appointments`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        calendarId,
        locationId,
        contactId,
        startTime: new Date(startMs).toISOString(),
        endTime: new Date(startMs + minutes * 60_000).toISOString(),
        title: `Discovery call – ${name}`,
        appointmentStatus: "confirmed",
        ignoreDateRange: false,
        toNotify: true,
        description: notes,
      }),
    });
    const appt = await apptRes.json().catch(() => ({}));
    if (!apptRes.ok) {
      const msg = Array.isArray(appt?.message) ? appt.message.join(", ") : appt?.message;
      return NextResponse.json({ error: msg ?? "That slot is no longer free in GHL." }, { status: apptRes.status === 400 || apptRes.status === 422 ? 409 : 502 });
    }
    return NextResponse.json({ ok: true, appointmentId: appt?.id ?? appt?.appointment?.id ?? null, contactId });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }
}
