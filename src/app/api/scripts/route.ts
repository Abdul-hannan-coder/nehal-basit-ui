/**
 * Shared storage for edited call-script cards, kept in a "Scripts" tab of the Google Sheet
 * through the Apps Script web app (SHEET_API_URL). Payload: { overrides: { [cardId]: text } }.
 */
function target(extra?: Record<string, string>) {
  const apiUrl = process.env.SHEET_API_URL;
  if (!apiUrl) return null;
  const url = new URL(apiUrl);
  if (process.env.SHEET_API_TOKEN) url.searchParams.set("token", process.env.SHEET_API_TOKEN);
  for (const [k, v] of Object.entries(extra ?? {})) url.searchParams.set(k, v);
  return url;
}

export async function GET() {
  const url = target({ action: "getScripts" });
  if (!url) return Response.json({ overrides: {}, configured: false });
  try {
    const resp = await fetch(url, { cache: "no-store", redirect: "follow" });
    const json = await resp.json();
    if (json?.error) throw new Error(String(json.error));
    return Response.json({ overrides: json.overrides ?? {}, configured: true });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}

export async function POST(request: Request) {
  const url = target();
  if (!url) return Response.json({ error: "SHEET_API_URL is not set" }, { status: 501 });
  try {
    const { overrides } = await request.json();
    if (!overrides || typeof overrides !== "object") throw new Error("Bad payload");
    const resp = await fetch(url, {
      method: "POST",
      redirect: "follow",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "saveScripts", overrides }),
    });
    const json = await resp.json();
    if (json?.error) throw new Error(String(json.error));
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
