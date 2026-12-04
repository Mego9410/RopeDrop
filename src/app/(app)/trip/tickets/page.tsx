import { and, asc, eq } from "drizzle-orm";
import { requireTrip, travellersFor } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { BrandIcon } from "@/components/brand-icon";
import { addDays, fmtDate } from "@/lib/time";

export const metadata = { title: "Tickets" };

export default async function Tickets({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const travellers = await travellersFor(trip.id, hid);
  const rows = await db.select({ t: schema.ticket, who: schema.traveller.name }).from(schema.ticket)
    .innerJoin(schema.traveller, eq(schema.traveller.id, schema.ticket.travellerId))
    .where(and(eq(schema.traveller.tripId, trip.id), eq(schema.ticket.householdId, hid))).orderBy(asc(schema.traveller.name));
  const opts = travellers.map((t) => ({ value: t.id, label: t.name }));
  return (
    <>
      <PageHeader title="Tickets" back="/trip" />
      <ErrorNote error={error} />
      {travellers.length === 0 ? <Empty>Add travellers first.</Empty> : <EntityForm entity="ticket" travellers={opts} />}
      {rows.length === 0 ? null : (
        <ul className="flex flex-col gap-3">
          {rows.map(({ t, who }) => (
            <li key={t.id} className="card">
              <div className="flex items-center gap-2"><BrandIcon name="ticket" className="text-lagoon" /><p className="t-title">{who}</p></div>
              <p className="mt-1">{t.product}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="chip bg-sand-50 text-ink">{t.parkDays} park days</span>
                {t.firstUseDate && <span className="chip bg-sand-50 text-ink">Use {fmtDate(t.firstUseDate)} – {fmtDate(addDays(t.firstUseDate, t.validDays - 1))}</span>}
                {t.bookingRef && <span className="chip bg-sand-50 text-ink">Ref {t.bookingRef}</span>}
              </div>
              <EntityForm entity="ticket" row={t} travellers={opts} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
