import "server-only";

export const GHL_BASE = "https://services.leadconnectorhq.com";

export function ghlConfig() {
  const token = process.env.GHL_PRIVATE_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  const calendarId = process.env.GHL_CALENDAR_ID;
  if (!token || !locationId || !calendarId) {
    throw new Error("GHL_PRIVATE_TOKEN, GHL_LOCATION_ID and GHL_CALENDAR_ID must be set");
  }
  return {
    locationId,
    calendarId,
    headers: {
      Authorization: `Bearer ${token}`,
      Version: "2021-04-15",
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  };
}
