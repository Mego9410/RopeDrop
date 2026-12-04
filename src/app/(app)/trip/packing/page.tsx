import { and, asc, eq } from "drizzle-orm";
import { Check, ListPlus } from "lucide-react";
import { requireTrip, travellersFor } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { addStarterPacking, togglePacked } from "@/actions/trip";

export const metadata = { title: "Packing" };

export default async function Packing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const travellers = await travellersFor(trip.id, hid);
  const rows = await db.select().from(schema.packingItem).where(and(eq(schema.packingItem.tripId, trip.id), eq(schema.packingItem.householdId, hid))).orderBy(asc(schema.packingItem.packed), asc(schema.packingItem.title));
  const lists = [...new Set(rows.map((r) => r.list))];
  const opts = travellers.map((t) => ({ value: t.id, label: t.name }));
  const packed = rows.filter((r) => r.packed).length;
  return (
    <>
      <PageHeader title="Packing" back="/trip" kicker={rows.length ? `${packed} of ${rows.length} done` : undefined} />
      <ErrorNote error={error} />
      <EntityForm entity="packing" travellers={opts} />
      {rows.length === 0 && (
        <form action={addStarterPacking} className="mb-4"><button className="btn btn-gold w-full"><ListPlus size={18} aria-hidden />Start with our usual list</button></form>
      )}
      {rows.length === 0 ? <Empty>Nothing on the lists yet.</Empty> : lists.map((l) => (
        <section key={l} className="mb-4">
          <h2 className="t-label text-ink-soft uppercase tracking-wider mb-2">{l}</h2>
          <ul className="card !p-0 divide">
            {rows.filter((r) => r.list === l).map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2 min-h-12">
                <form action={togglePacked}>
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="packed" value={r.packed ? "0" : "1"} />
                  <button aria-label={`${r.packed ? "Unpack" : "Pack"} ${r.title}`} className={`size-7 rounded-[8px] border-2 flex items-center justify-center ${r.packed ? "bg-jungle border-jungle text-sand-50" : "border-sand-200"}`}>
                    {r.packed && <Check size={16} aria-hidden />}
                  </button>
                </form>
                <div className={`flex-1 min-w-0 ${r.packed ? "line-through text-ink-soft" : ""}`}>
                  {r.title}{r.travellerId && <span className="t-caption text-ink-soft"> · {travellers.find((t) => t.id === r.travellerId)?.name}</span>}
                </div>
                <EntityForm entity="packing" row={r} travellers={opts} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
