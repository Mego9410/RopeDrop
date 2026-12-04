import { and, asc, eq } from "drizzle-orm";
import { Car } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { fmtInstant, PARK_TZ } from "@/lib/time";

export const metadata = { title: "Transport" };
const KIND = { car_hire: "Car hire", transfer: "Transfer", parking: "Airport parking" };

export default async function Transport({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const rows = await db.select().from(schema.transport).where(and(eq(schema.transport.tripId, trip.id), eq(schema.transport.householdId, hid))).orderBy(asc(schema.transport.pickupAt));
  return (
    <>
      <PageHeader title="Transport" back="/trip" />
      <ErrorNote error={error} />
      <EntityForm entity="transport" />
      {rows.length === 0 ? <Empty>No car hire, transfers or parking yet.</Empty> : (
        <ul className="flex flex-col gap-3">
          {rows.map((t) => (
            <li key={t.id} className="card">
              <div className="flex items-center gap-2"><Car className="text-lagoon" aria-hidden /><p className="t-title">{KIND[t.kind]}{t.provider ? ` · ${t.provider}` : ""}</p></div>
              <p className="t-caption text-ink-soft mt-1">
                {t.pickupAt && <>Pick up {fmtInstant(t.pickupAt, PARK_TZ)}</>}{t.dropoffAt && <> · Drop off {fmtInstant(t.dropoffAt, PARK_TZ)}</>}
              </p>
              {t.bookingRef && <span className="chip bg-sand-50 text-ink mt-2">Ref {t.bookingRef}</span>}
              {t.notes && <p className="mt-2 text-ink-soft whitespace-pre-line">{t.notes}</p>}
              <EntityForm entity="transport" row={t} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
