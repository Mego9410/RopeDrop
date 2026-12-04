import { and, asc, eq } from "drizzle-orm";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { BrandIcon } from "@/components/brand-icon";
import { fmtInstant, PARK_TZ } from "@/lib/time";

export const metadata = { title: "Reservations" };
const KIND = { dining: "Dining", lightning_lane: "Lightning Lane", party: "Party", experience: "Experience" };
const ICON = { dining: "quick-service", lightning_lane: "lightning-lane", party: "fireworks", experience: "ticket" };

export default async function Reservations({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const rows = await db.select().from(schema.reservation).where(and(eq(schema.reservation.tripId, trip.id), eq(schema.reservation.householdId, hid))).orderBy(asc(schema.reservation.startsAt));
  const attractions = (await db.select({ id: schema.attraction.id, name: schema.attraction.name, park: schema.attraction.parkId }).from(schema.attraction).orderBy(asc(schema.attraction.parkId), asc(schema.attraction.name)))
    .map((a) => ({ value: a.id, label: `${a.name} (${a.park.toUpperCase()})` }));
  return (
    <>
      <PageHeader title="Reservations" back="/trip" />
      <ErrorNote error={error} />
      <EntityForm entity="reservation" attractions={attractions} />
      {rows.length === 0 ? <Empty>No dining, Lightning Lane or party bookings yet.</Empty> : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const cancelSoon = r.cancelBy && new Date(r.cancelBy) > new Date() && new Date(r.cancelBy).getTime() - Date.now() < 2 * 86400000;
            return (
              <li key={r.id} className={`card ${new Date(r.startsAt) < new Date() ? "opacity-60" : ""}`}>
                <div className="flex items-center gap-2 t-label text-ink-soft"><BrandIcon name={ICON[r.kind]} size={16} className={r.kind === "lightning_lane" ? "text-gold-700" : "text-lagoon"} />{KIND[r.kind]}</div>
                <p className="t-title mt-1">{r.venue}</p>
                <p className="t-caption text-ink-soft">{fmtInstant(r.startsAt, PARK_TZ)}{r.endsAt ? ` – ${fmtInstant(r.endsAt, PARK_TZ, { hour: "2-digit", minute: "2-digit" })}` : ""} Orlando time</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {r.partySize && <span className="chip bg-sand-50 text-ink">{r.partySize} people</span>}
                  {r.confirmation && <span className="chip bg-sand-50 text-ink">#{r.confirmation}</span>}
                  {r.costUsd && <span className="chip bg-sand-50 text-ink">${r.costUsd}</span>}
                  {r.cancelBy && <span className={`chip ${cancelSoon ? "bg-danger text-sand-50" : "bg-sand-50 text-ink"}`}>Cancel by {fmtInstant(r.cancelBy, PARK_TZ)}</span>}
                </div>
                {r.notes && <p className="mt-2 text-ink-soft whitespace-pre-line">{r.notes}</p>}
                <EntityForm entity="reservation" row={r} attractions={attractions} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
