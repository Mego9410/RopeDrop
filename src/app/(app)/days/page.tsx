import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import { ChevronRight } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { parkDays } from "@/lib/queries";
import { PageHeader, ParkTag, Empty } from "@/components/ui";
import { fmtDate, fmtTime, todayIn, PARK_TZ } from "@/lib/time";
import { BrandIcon } from "@/components/brand-icon";

export const metadata = { title: "Days" };

export default async function Days() {
  const { db, hid, trip } = await requireTrip();
  const days = await parkDays(db, hid, trip.id);
  const counts = days.length ? await db.select({ id: schema.planStep.parkDayId, total: sql<number>`count(*)::int`, done: sql<number>`count(*) filter (where ${schema.planStep.status} = 'done')::int` })
    .from(schema.planStep).where(and(eq(schema.planStep.householdId, hid), inArray(schema.planStep.parkDayId, days.map((d) => d.id)))).groupBy(schema.planStep.parkDayId) : [];
  const today = todayIn(PARK_TZ);
  const parks = days.filter((d) => d.parkId && !["rest", "springs"].includes(d.parkId)).length;
  return (
    <>
      <PageHeader title="Days" kicker={`${days.length} days · ${parks} in the parks`} />
      {days.length === 0 ? <Empty>No days yet. Check the trip dates in settings.</Empty> : (
        <ol className="flex flex-col gap-2">
          {days.map((d, i) => {
            const c = counts.find((x) => x.id === d.id);
            const isToday = d.day === today;
            return (
              <li key={d.id}>
                <Link href={`/days/${d.day}`} className={`card flex items-center gap-3 !py-3 ${isToday ? "ring-2 ring-gold" : ""} ${d.day < today ? "opacity-70" : ""}`}>
                  <div className="w-12 text-center shrink-0">
                    <p className="t-caption text-ink-soft">Day {i + 1}</p>
                    <p className="t-display-md text-twilight leading-none">{d.day.slice(8)}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">{fmtDate(d.day, { weekday: "long", month: "short" })}{isToday && <span className="text-gold-700"> · Today</span>}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1 items-center">
                      <ParkTag parkId={d.parkId} size="sm" />
                      {d.secondParkId && <><span className="t-caption text-ink-soft">then</span><ParkTag parkId={d.secondParkId} size="sm" /></>}
                      {d.earlyEntryAt && <BrandIcon name="early-entry" size={16} className="text-coral" aria-label="Early Entry" />}
                      {d.opensAt && <span className="t-caption text-ink-soft">{fmtTime(d.opensAt)}–{fmtTime(d.closesAt)}</span>}
                      {c && <span className="t-caption text-ink-soft">· {c.done}/{c.total} done</span>}
                    </div>
                  </div>
                  <ChevronRight className="text-ink-soft" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
