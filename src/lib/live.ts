import "server-only";
// Live data from free public APIs. Every call is cached and failure-tolerant: the app works without them.

const TPW = "https://api.themeparks.wiki/v1";

/** ThemeParks.wiki entity ids for the Walt Disney World parks. */
export const PARK_EXT: Record<string, string> = {
  mk: "75ea578a-adc8-4116-a54d-dccb60765ef9",
  epcot: "47f90d2c-e191-4239-a466-5892ef59a88b",
  studios: "288747d1-8b4f-4a64-867e-ea7c9b27bad8",
  ak: "1c84a229-8862-4648-9c71-378ddd2c7693",
};

const PARK_NAME: Record<string, RegExp> = { mk: /magic kingdom/i, epcot: /epcot/i, studios: /hollywood studios/i, ak: /animal kingdom/i };

/** Resolve a park's ThemeParks.wiki id from the resort's children, falling back to the known ids above. */
export async function parkExtId(parkId: string): Promise<string | undefined> {
  const data = await getJson<{ children?: { id: string; name: string; entityType: string }[] }>(`${TPW}/entity/waltdisneyworldresort/children`, 7 * 86400);
  const hit = data?.children?.find((c) => c.entityType === "PARK" && PARK_NAME[parkId]?.test(c.name));
  return hit?.id ?? PARK_EXT[parkId];
}

export type LiveRide = { id: string; name: string; status: string; wait: number | null; llReturn?: string | null };

async function getJson<T>(url: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate }, headers: { Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch { return null; }
}

/** Current standby waits for a park, keyed by ThemeParks.wiki entity id and lower-cased name. */
export async function liveWaits(parkId: string): Promise<Map<string, LiveRide>> {
  const out = new Map<string, LiveRide>();
  const ext = await parkExtId(parkId);
  if (!ext) return out;
  const data = await getJson<{ liveData?: any[] }>(`${TPW}/entity/${ext}/live`, 120);
  for (const e of data?.liveData ?? []) {
    if (e.entityType !== "ATTRACTION" && e.entityType !== "SHOW") continue;
    const r: LiveRide = {
      id: e.id, name: e.name, status: e.status ?? "UNKNOWN",
      wait: e.queue?.STANDBY?.waitTime ?? null,
      llReturn: e.queue?.RETURN_TIME?.returnStart ?? e.queue?.PAID_RETURN_TIME?.returnStart ?? null,
    };
    out.set(e.id, r);
    out.set(normalise(e.name), r);
  }
  return out;
}

export function normalise(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Opening hours for a park on a date (Orlando local), including Early Entry if listed. */
export async function parkHours(parkId: string, date: string) {
  const ext = await parkExtId(parkId);
  if (!ext) return null;
  const data = await getJson<{ schedule?: any[] }>(`${TPW}/entity/${ext}/schedule`, 6 * 3600);
  const rows = (data?.schedule ?? []).filter((s) => s.date === date);
  const op = rows.find((s) => s.type === "OPERATING");
  const ee = rows.find((s) => s.type === "TICKETED_EVENT" && /early/i.test(s.description ?? "")) ?? rows.find((s) => /early entry/i.test(s.description ?? ""));
  const t = (iso?: string) => (iso ? iso.slice(11, 16) : null);
  return op ? { opensAt: t(op.openingTime), closesAt: t(op.closingTime), earlyEntryAt: t(ee?.openingTime) } : null;
}

/** Daily forecast for Walt Disney World (Open-Meteo, no key). Up to 16 days ahead. */
export async function forecast(date: string) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=28.385&longitude=-81.564&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=celsius&timezone=America%2FNew_York&start_date=${date}&end_date=${date}`;
  const data = await getJson<{ daily?: any }>(url, 3 * 3600);
  const d = data?.daily;
  if (!d?.time?.length) return null;
  return { code: d.weather_code[0] as number, max: Math.round(d.temperature_2m_max[0]), min: Math.round(d.temperature_2m_min[0]), rain: d.precipitation_probability_max[0] as number };
}

export function weatherLabel(code: number) {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 82) return "Showers";
  if (code >= 95) return "Thunderstorms";
  return "Mixed";
}

/** Exchange rate from → to (Frankfurter, ECB rates, no key). */
export async function fxRate(from: string, to: string): Promise<number | null> {
  if (from === to) return 1;
  const data = await getJson<{ rates?: Record<string, number> }>(`https://api.frankfurter.app/latest?from=${from}&to=${to}`, 6 * 3600);
  return data?.rates?.[to] ?? null;
}

/** Flight status via AeroDataBox (optional; needs AERODATABOX_API_KEY). */
export async function flightStatus(flightNo: string, date: string) {
  const key = process.env.AERODATABOX_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(flightNo.replace(/\s+/g, ""))}/${date}`, {
      headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": "aerodatabox.p.rapidapi.com" }, cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const [f] = (await res.json()) as any[];
    if (!f) return null;
    return {
      status: f.status as string,
      depActual: f.departure?.revisedTime?.utc ?? f.departure?.actualTime?.utc ?? null,
      arrActual: f.arrival?.revisedTime?.utc ?? f.arrival?.predictedTime?.utc ?? null,
      depGate: f.departure?.gate ?? null, depTerminal: f.departure?.terminal ?? null, arrTerminal: f.arrival?.terminal ?? null,
    };
  } catch { return null; }
}
