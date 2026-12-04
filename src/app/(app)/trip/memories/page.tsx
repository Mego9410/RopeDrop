import { and, desc, eq } from "drizzle-orm";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty, Field } from "@/components/ui";
import { ErrorNote } from "@/components/entity-form";
import { addMemory, deleteMemory } from "@/actions/trip";
import { parkDays } from "@/lib/queries";
import { fmtDate } from "@/lib/time";
import { parkById } from "@/lib/rides";

export const metadata = { title: "Memories" };

export default async function Memories({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const days = await parkDays(db, hid, trip.id);
  const rows = await db.select({ m: schema.memory, day: schema.parkDay.day, park: schema.parkDay.parkId }).from(schema.memory)
    .leftJoin(schema.parkDay, eq(schema.parkDay.id, schema.memory.parkDayId))
    .where(and(eq(schema.memory.householdId, hid), eq(schema.parkDay.tripId, trip.id))).orderBy(desc(schema.memory.createdAt));
  return (
    <>
      <PageHeader title="Memories" back="/trip" />
      <ErrorNote error={error} />
      <details className="mb-4">
        <summary className="btn btn-ghost w-full">Add a photo</summary>
        <form action={addMemory} className="card mt-3 flex flex-col gap-3">
          <Field label="Photo"><input type="file" name="photo" accept="image/*" required className="text-sm" /></Field>
          <Field label="Day"><select className="input" name="parkDayId" required>{days.map((d) => <option key={d.id} value={d.id}>{fmtDate(d.day)}{d.parkId ? ` · ${parkById(d.parkId)?.name}` : ""}</option>)}</select></Field>
          <Field label="Caption"><input className="input" name="caption" /></Field>
          <button className="btn btn-sm self-end">Save</button>
        </form>
      </details>
      {rows.length === 0 ? <Empty>Photos you add on each day collect here.</Empty> : (
        <ul className="grid grid-cols-2 gap-3">
          {rows.map(({ m, day, park }) => (
            <li key={m.id} className="card !p-0 overflow-hidden">
              <img src={m.blobUrl} alt={m.caption ?? ""} className="w-full aspect-square object-cover" loading="lazy" />
              <div className="p-2">
                {m.caption && <p className="t-caption">{m.caption}</p>}
                <p className="t-caption text-ink-soft">{day ? fmtDate(day) : ""}{park ? ` · ${parkById(park)?.short}` : ""}</p>
                <form action={deleteMemory}><input type="hidden" name="id" value={m.id} /><button className="t-caption text-danger">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
