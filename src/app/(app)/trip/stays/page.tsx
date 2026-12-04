import { and, asc, eq } from "drizzle-orm";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { BrandIcon } from "@/components/brand-icon";
import { daysBetween, fmtDate } from "@/lib/time";
import { setStayPhoto } from "@/actions/trip";

export const metadata = { title: "Stays" };
const KIND = { disney_resort: "Disney resort", villa: "Villa", hotel: "Hotel" };

export default async function Stays({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const rows = await db.select().from(schema.stay).where(and(eq(schema.stay.tripId, trip.id), eq(schema.stay.householdId, hid))).orderBy(asc(schema.stay.checkIn));
  return (
    <>
      <PageHeader title="Stays" back="/trip" />
      <ErrorNote error={error} />
      <EntityForm entity="stay" />
      {rows.length === 0 ? <Empty>Add where you&apos;re staying. Disney resort perks drive the booking-window deadlines.</Empty> : (
        <ul className="flex flex-col gap-3">
          {rows.map((s) => (
            <li key={s.id} className="card !p-0 overflow-hidden">
              {s.photoBlobUrl && <img src={s.photoBlobUrl} alt="" className="w-full h-40 object-cover" />}
              <div className="p-4">
                <p className="t-label text-lagoon">{KIND[s.kind]}</p>
                <p className="t-title">{s.name}</p>
                <p className="t-caption text-ink-soft">{fmtDate(s.checkIn)} – {fmtDate(s.checkOut)} · {daysBetween(s.checkIn, s.checkOut)} nights</p>
                {s.address && <a className="link t-caption block mt-1" href={`https://maps.apple.com/?q=${encodeURIComponent(s.address)}`}>{s.address}</a>}
                <div className="flex flex-wrap gap-2 mt-2">
                  {s.bookingRef && <span className="chip bg-sand-50 text-ink">Ref {s.bookingRef}</span>}
                  {s.perkEarlyEntry && <span className="chip bg-coral text-sand-50"><BrandIcon name="early-entry" size={14} />Early Entry</span>}
                  {s.perkLl7day && <span className="chip bg-gold text-ink"><BrandIcon name="lightning-lane" size={14} />LL at 7 days</span>}
                  {s.perkAdr60plus10 && <span className="chip bg-lagoon text-sand-50">Dining 60+10</span>}
                </div>
                {s.notes && <p className="mt-2 text-ink-soft whitespace-pre-line">{s.notes}</p>}
                <details className="mt-2">
                  <summary className="link t-label">{s.photoBlobUrl ? "Change photo" : "Add a photo"}</summary>
                  <form action={setStayPhoto} className="flex gap-2 mt-2 items-center">
                    <input type="hidden" name="stayId" value={s.id} />
                    <input type="file" name="photo" accept="image/*" required className="text-sm flex-1 min-w-0" />
                    <button className="btn btn-sm">Upload</button>
                  </form>
                </details>
                <EntityForm entity="stay" row={s} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
