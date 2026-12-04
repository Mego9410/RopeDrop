import { and, asc, eq } from "drizzle-orm";
import { Plane } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { fmtInstant, utcToZoned } from "@/lib/time";
import { flightStatus } from "@/lib/live";

export const metadata = { title: "Flights" };
export const dynamic = "force-dynamic";

export default async function Flights({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const rows = await db.select().from(schema.flight).where(and(eq(schema.flight.tripId, trip.id), eq(schema.flight.householdId, hid))).orderBy(asc(schema.flight.schedDepUtc));

  // Refresh status for flights departing within 48 hours, at most every 10 minutes.
  for (const f of rows) {
    const hrs = (new Date(f.schedDepUtc).getTime() - Date.now()) / 3600000;
    const stale = !f.statusFetchedAt || Date.now() - new Date(f.statusFetchedAt).getTime() > 10 * 60000;
    if (f.flightNo && hrs < 48 && hrs > -24 && stale) {
      const st = await flightStatus(f.flightNo, utcToZoned(f.schedDepUtc, f.depTz).date);
      if (st) {
        await db.update(schema.flight).set({ statusCache: st, statusFetchedAt: new Date() }).where(eq(schema.flight.id, f.id));
        f.statusCache = st;
      }
    }
  }

  return (
    <>
      <PageHeader title="Flights" back="/trip" />
      <ErrorNote error={error} />
      <EntityForm entity="flight" />
      {rows.length === 0 ? <Empty>No flights yet.</Empty> : (
        <ul className="flex flex-col gap-3">
          {rows.map((f) => {
            const st = f.statusCache as null | { status: string; depGate?: string; depTerminal?: string };
            return (
              <li key={f.id} className="card">
                <div className="flex items-center gap-2 t-label text-ink-soft"><Plane size={16} aria-hidden />{[f.airline, f.flightNo].filter(Boolean).join(" ")}</div>
                <div className="flex items-center justify-between mt-2">
                  <div><p className="t-display-md text-twilight">{f.depAirport}</p><p className="t-caption text-ink-soft">{fmtInstant(f.schedDepUtc, f.depTz)}</p></div>
                  <span className="text-gold-700 text-2xl" aria-hidden>→</span>
                  <div className="text-right"><p className="t-display-md text-twilight">{f.arrAirport}</p><p className="t-caption text-ink-soft">{fmtInstant(f.schedArrUtc, f.arrTz)}</p></div>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {f.bookingRef && <span className="chip bg-sand-50 text-ink">Ref {f.bookingRef}</span>}
                  {f.seats && <span className="chip bg-sand-50 text-ink">Seats {f.seats}</span>}
                  {f.baggage && <span className="chip bg-sand-50 text-ink">{f.baggage}</span>}
                  {st && <span className={`chip ${/cancel|divert/i.test(st.status) ? "bg-danger text-sand-50" : /delay/i.test(st.status) ? "bg-gold text-ink" : "bg-jungle text-sand-50"}`}>{st.status}{st.depTerminal ? ` · T${st.depTerminal}` : ""}{st.depGate ? ` · Gate ${st.depGate}` : ""}</span>}
                </div>
                <EntityForm entity="flight" row={f} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
