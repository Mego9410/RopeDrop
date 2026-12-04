import Link from "next/link";
import { requireTrip, travellersFor } from "@/lib/context";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { BrandIcon } from "@/components/brand-icon";
import { cmToIn } from "@/lib/rides";

export const metadata = { title: "Travellers" };

const BAND = { adult: "Adult credits", child: "Child credits", under3: "No credits" };

export default async function Travellers({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  const { trip, hid } = await requireTrip();
  const sp = await searchParams;
  const rows = await travellersFor(trip.id, hid);
  return (
    <>
      <PageHeader title="Travellers" back="/trip" />
      {sp.new && <p className="card mb-4 !bg-lagoon text-sand-50">Trip created. Add everyone who&apos;s going. Heights decide which rides each person can do.</p>}
      <ErrorNote error={sp.error} />
      <EntityForm entity="traveller" open={rows.length === 0} />
      {rows.length === 0 ? <Empty>No one added yet.</Empty> : (
        <ul className="flex flex-col gap-3">
          {rows.map((t) => (
            <li key={t.id} className="card">
              <div className="flex items-center justify-between gap-2">
                <p className="t-title">{t.name}</p>
                <span className="chip bg-sand-200 text-ink">{t.isAdult ? "Adult" : "Child"}</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="chip bg-sand-50 text-ink"><BrandIcon name="height" size={14} />{t.heightCm ? `${t.heightCm} cm (${cmToIn(t.heightCm)} in)` : "Height not measured"}</span>
                <span className="chip bg-sand-50 text-ink"><BrandIcon name="quick-service" size={14} />{BAND[t.diningBand]}</span>
              </div>
              <EntityForm entity="traveller" row={t} />
            </li>
          ))}
        </ul>
      )}
      {sp.new && rows.length > 0 && <Link href="/trip/stays" className="btn w-full mt-6">Next: where you&apos;re staying</Link>}
    </>
  );
}
