// Deadline rules. A rule is text like:
//   "resort_check_in - 60d @ 06:00 America/New_York"
//   "park_day:2027-04-03 - 3d @ 07:00 America/New_York"
//   "flight_dep - 24h"
//   "trip_start - 72h"
// Anchors resolve against the trip's data. A null rule means a manually entered date.
import { addDays, zonedToUtc, PARK_TZ } from "./time.ts";

export type Anchors = {
  trip_start?: string;          // YYYY-MM-DD
  resort_check_in?: string;     // YYYY-MM-DD (earliest Disney resort check-in)
  flight_dep?: Date;            // first outbound flight, UTC instant
};

const RULE = /^\s*([a-z_]+)(?::(\d{4}-\d{2}-\d{2}))?\s*(?:([+-])\s*(\d+)\s*([dh]))?\s*(?:@\s*(\d{2}:\d{2})(?:\s+([A-Za-z_]+\/[A-Za-z_]+))?)?\s*$/;

export function parseRule(rule: string) {
  const m = rule.match(RULE);
  if (!m) return null;
  const [, anchor, anchorDate, sign, n, unit, at, tz] = m;
  return { anchor, anchorDate, offset: n ? (sign === "-" ? -1 : 1) * Number(n) : 0, unit: (unit ?? "d") as "d" | "h", at, tz: tz ?? PARK_TZ };
}

/** Resolve a rule to a UTC instant, or null if its anchor is unknown. */
export function resolveRule(rule: string, anchors: Anchors): Date | null {
  const r = parseRule(rule);
  if (!r) return null;
  if (r.anchor === "flight_dep") {
    if (!anchors.flight_dep) return null;
    const ms = r.unit === "h" ? r.offset * 3600000 : r.offset * 86400000;
    return new Date(anchors.flight_dep.getTime() + ms);
  }
  const base = r.anchor === "park_day" ? r.anchorDate
    : r.anchor === "trip_start" ? anchors.trip_start
    : r.anchor === "resort_check_in" ? anchors.resort_check_in
    : undefined;
  if (!base) return null;
  if (r.unit === "h") {
    const start = zonedToUtc(base, r.at ?? "00:00", r.tz);
    return new Date(start.getTime() + r.offset * 3600000);
  }
  return zonedToUtc(addDays(base, r.offset), r.at ?? "00:00", r.tz);
}

export type SuggestedDeadline = { title: string; rule: string };

/** Standard deadlines for a Walt Disney World trip, given what the trip holds. */
export function suggestedDeadlines(opts: {
  hasDisneyResort: boolean; adr60plus10: boolean; ll7day: boolean; hasFlight: boolean; parkDays: string[];
}): SuggestedDeadline[] {
  const out: SuggestedDeadline[] = [];
  if (opts.hasDisneyResort) {
    out.push({ title: opts.adr60plus10 ? "Dining reservations open (60 days + length of stay)" : "Dining reservations open", rule: "resort_check_in - 60d @ 06:00 America/New_York" });
  } else if (opts.parkDays[0]) {
    out.push({ title: "Dining reservations open for first park day", rule: `park_day:${opts.parkDays[0]} - 60d @ 06:00 America/New_York` });
  }
  if (opts.hasDisneyResort && opts.ll7day) {
    out.push({ title: "Lightning Lane bookings open (whole stay, resort guests)", rule: "resort_check_in - 7d @ 07:00 America/New_York" });
  } else {
    for (const d of opts.parkDays) out.push({ title: `Lightning Lane bookings open for ${d}`, rule: `park_day:${d} - 3d @ 07:00 America/New_York` });
  }
  out.push({ title: "ESTA approved for every traveller", rule: "trip_start - 72h @ 00:00 Europe/London" });
  if (opts.hasFlight) out.push({ title: "Online check-in opens", rule: "flight_dep - 24h" });
  return out;
}
