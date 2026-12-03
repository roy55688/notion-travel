export async function fetchTripTitle() {
  try {
    const response = await fetch("/.netlify/functions/trip-info", {
      cache: "no-store", signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) return "";
    const data = await response.json();
    return typeof data.title === "string" ? data.title.trim() : "";
  } catch {
    // A missing parent-page permission must not prevent reading the trip or saving it offline.
    return "";
  }
}
