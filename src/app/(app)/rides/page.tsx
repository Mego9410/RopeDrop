import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { requireTrip, travellersFor } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { BrandIcon } from "@/components/brand-icon";
import { PARKS, eligibility, cmToIn } from "@/lib/rides";
import { setRidePref } from "@/actions/trip";

export const metadata = { title: "Rides" };

const PRIORITIES = [
  { v: "must", label: "Must", on: "bg-twilight text-sand-50" },
  { v: "nice", label: "Nice", on: "bg-lagoon text-sand-50" },
  { v: "skip", label: "Skip", on: "bg-sand-200 text-ink" },
] as const;

export default async function Rides({ searchParams }: { searchParams: Promise<{ park?: string; who?: string }> }) {
  const sp = await searchParams;
  const parkId = PARKS.some((p) => p.id === sp.park) ? sp.park! : "mk";
  const { db, hid, trip } = await requireTrip();
  const [attractions, travellers, prefs] = await Promise.all([
    db.select().from(schema.attraction).where(eq(schema.attraction.parkId, parkId)).orderBy(asc(schema.attraction.land), asc(schema.attraction.name)),
    travellersFor(trip.id, hid),
    db.select().from(schema.ridePref).where(and(eq(schema.ridePref.tripId, trip.id), eq(schema.ridePref.householdId, hid))),
  ]);
  const prefOf = (id: string) => prefs.find((p) => p.attractionId === id)?.priority;
  const lands = [...new Set(attractions.map((a) => a.land ?? "Other"))];
  const musts = attractions.filter((a) => prefOf(a.id) === "must").length;
  const shortest = travellers.filter((t) => t.heightCm).sort((a, b) => a.heightCm! - b.heightCm!)[0];

  return (
    <>
      <PageHeader title="Rides" kicker={`${musts} must-do${musts === 1 ? "" : "s"} here`} />
      <nav aria-label="Parks" className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-2 mb-4">
        {PARKS.filter((p) => !["rest", "springs"].includes(p.id)).map((p) => (
          <Link key={p.id} href={`/rides?park=${p.id}`} aria-current={p.id === parkId ? "page" : undefined}
            className={`tag !text-sm !px-4 !py-1.5 whitespace-nowrap ${p.id === parkId ? "" : "!bg-sand-100 !text-ink"}`} style={p.id === parkId ? { background: p.color } : undefined}>{p.name}</Link>
        ))}
      </nav>
      {travellers.some((t) => t.heightCm == null) && (
        <p className="card mb-4 t-caption text-gold-700 flex gap-2 items-center"><BrandIcon name="height" size={16} />Add everyone&apos;s height in <Link href="/trip/travellers" className="link">Travellers</Link> to see who can ride.</p>
      )}
      {attractions.length === 0 ? <Empty>No attractions loaded. Run the seed script.</Empty> : lands.map((land) => (
        <section key={land} className="mb-5">
          <h2 className="t-label text-ink-soft uppercase tracking-wider mb-2">{land}</h2>
          <ul className="flex flex-col gap-2">
            {attractions.filter((a) => (a.land ?? "Other") === land).map((a) => {
              const el = eligibility(a.minHeightCm, travellers);
              const pref = prefOf(a.id);
              return (
                <li key={a.id} className={`card !py-3 ${pref === "skip" ? "opacity-60" : ""}`}>
                  <p className="font-bold">{a.name}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {a.minHeightCm ? (
                      <span className={`chip !text-[11px] ${el.cannot.length ? "bg-gold text-ink" : "bg-sand-50 text-ink"}`}><BrandIcon name="height" size={12} />{a.minHeightCm} cm / {cmToIn(a.minHeightCm)} in</span>
                    ) : <span className="chip !text-[11px] bg-sand-50 text-ink-soft">Any height</span>}
                    {a.llType !== "none" && <span className="chip !text-[11px] bg-gold text-ink"><BrandIcon name="lightning-lane" size={12} />{a.llType === "single" ? "Single Pass" : "Multi Pass"}</span>}
                    {a.riderSwitch && <span className="chip !text-[11px] bg-sand-50 text-ink"><BrandIcon name="rider-switch" size={12} />Rider Switch</span>}
                    {a.indoor && <span className="chip !text-[11px] bg-sand-50 text-ink">Indoors</span>}
                    {a.kind !== "ride" && <span className="chip !text-[11px] bg-sand-50 text-ink">{a.kind === "show" ? "Show" : a.kind === "meet" ? "Meet & greet" : "Other"}</span>}
                  </div>
                  {el.cannot.length > 0 && <p className="t-caption text-gold-700 mt-1">{el.cannot.join(", ")} can&apos;t ride yet{shortest && el.cannot.includes(shortest.name) ? ` (${a.minHeightCm! - shortest.heightCm!} cm to go)` : ""}.</p>}
                  <div className="flex gap-1.5 mt-2" role="group" aria-label={`Priority for ${a.name}`}>
                    {PRIORITIES.map((p) => (
                      <form key={p.v} action={setRidePref}>
                        <input type="hidden" name="attractionId" value={a.id} /><input type="hidden" name="priority" value={pref === p.v ? "clear" : p.v} />
                        <button aria-pressed={pref === p.v} className={`chip !px-3 !py-1 border-[1.5px] ${pref === p.v ? `${p.on} border-transparent` : "border-sand-200 text-ink-soft"}`}>{p.label}</button>
                      </form>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="t-caption text-ink-soft">Heights and Lightning Lane types change. Check the Disney app before you go{attractions.some((a) => a.lastVerified) ? "" : "; these haven't been verified yet"}.</p>
    </>
  );
}
