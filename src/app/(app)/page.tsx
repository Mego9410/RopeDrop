import Link from "next/link";
import { ChevronRight, Plane, CalendarClock, AlertTriangle } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { parkDays, upcomingReservations, openDeadlines, diningPlans } from "@/lib/queries";
import { daysBetween, fmtDate, fmtInstant, fmtTime, todayIn, PARK_TZ } from "@/lib/time";
import { ParkTag, Section, Empty } from "@/components/ui";
import { BrandIcon } from "@/components/brand-icon";
import { forecast, weatherLabel } from "@/lib/live";
import { schema } from "@/db";
import { and, asc, eq, gte } from "drizzle-orm";
import { switchTrip } from "@/actions/trip";
import { pace } from "@/lib/credits";

export const dynamic = "force-dynamic";

export default async function Today() {
  const { db, hid, trip, trips } = await requireTrip();
  const today = todayIn(PARK_TZ);
  const [days, reservations, deadlines, plans, flights] = await Promise.all([
    parkDays(db, hid, trip.id),
    upcomingReservations(db, hid, trip.id, new Date(), 3),
    openDeadlines(db, hid, trip.id),
    diningPlans(db, hid, trip.id),
    db.select().from(schema.flight).where(and(eq(schema.flight.tripId, trip.id), eq(schema.flight.householdId, hid), gte(schema.flight.schedDepUtc, new Date()))).orderBy(asc(schema.flight.schedDepUtc)).limit(1),
  ]);
  const until = daysBetween(today, trip.startDate);
  const length = daysBetween(trip.startDate, trip.endDate) + 1;
  const during = today >= trip.startDate && today <= trip.endDate;
  const after = today > trip.endDate;
  const focusDay = days.find((d) => d.day >= today && d.parkId) ?? days.find((d) => d.day >= today);
  const weather = focusDay && daysBetween(today, focusDay.day) <= 14 ? await forecast(focusDay.day) : null;
  const soon = deadlines.slice(0, 3);
  const flight = flights[0];

  return (
    <>
      <div className="flex items-center justify-between mb-4 pt-2">
        <img src="/rope-drop-mark.svg" alt="Rope Drop" width={40} height={40} className="rounded-[10px]" />
        {trips.length > 1 && (
          <form action={switchTrip} className="flex gap-2">
            <select name="tripId" defaultValue={trip.id} className="input !min-h-9 !py-1 text-sm" aria-label="Trip">
              {trips.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <button className="btn btn-sm btn-ghost">Go</button>
          </form>
        )}
      </div>

      <section className="hero mb-6 relative overflow-hidden" aria-label="Countdown">
        <BrandIcon name="fireworks" size={120} className="absolute -right-6 -top-6 text-twilight-600" />
        <p className="t-label text-gold uppercase tracking-wider relative">{trip.title}</p>
        {during ? (
          <>
            <p className="t-numeral text-gold mt-3 relative">Day {daysBetween(trip.startDate, today) + 1}</p>
            <p className="t-title relative">of {length}. Have a magical day.</p>
          </>
        ) : after ? (
          <>
            <p className="t-display-lg mt-3 relative">Welcome home</p>
            <Link href="/trip/memories" className="text-gold t-label mt-2 inline-block relative">Look back at the memories →</Link>
          </>
        ) : (
          <>
            <p className="t-numeral text-gold mt-3 relative">{until}</p>
            <p className="t-title relative">{until === 1 ? "sleep" : "sleeps"} until we go</p>
          </>
        )}
        <p className="t-caption text-sand-200 mt-4 relative">{fmtDate(trip.startDate, { day: "numeric", month: "long" })} – {fmtDate(trip.endDate, { day: "numeric", month: "long", year: "numeric" })}</p>
      </section>

      {flight && daysBetween(today, flight.schedDepUtc.toISOString().slice(0, 10)) <= 2 && (
        <Link href="/trip/flights" className="card flex items-center gap-3 mb-6">
          <Plane className="text-lagoon shrink-0" aria-hidden />
          <div className="flex-1 min-w-0">
            <p className="t-title">{flight.flightNo ?? "Flight"} {flight.depAirport} → {flight.arrAirport}</p>
            <p className="t-caption text-ink-soft">Departs {fmtInstant(flight.schedDepUtc, flight.depTz)} {flight.depTz === "Europe/London" ? "UK time" : "local"}</p>
          </div>
          <ChevronRight aria-hidden className="text-ink-soft" />
        </Link>
      )}

      {focusDay && (
        <Section title={focusDay.day === today ? "Today" : "Next park day"}>
          <Link href={`/days/${focusDay.day}`} className="card block">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="t-title">{fmtDate(focusDay.day, { weekday: "long", day: "numeric", month: "long" })}</p>
              <ParkTag parkId={focusDay.parkId} />
            </div>
            <div className="flex flex-wrap gap-2 text-ink-soft t-caption">
              {focusDay.earlyEntryAt && <span className="chip bg-coral text-sand-50"><BrandIcon name="early-entry" size={14} />Early Entry {fmtTime(focusDay.earlyEntryAt)}</span>}
              {focusDay.opensAt && <span className="chip bg-sand-200 text-ink">Open {fmtTime(focusDay.opensAt)}–{fmtTime(focusDay.closesAt)}</span>}
              {weather && (
                <span className={`chip ${weather.code >= 95 ? "bg-danger text-sand-50" : "bg-sand-200 text-ink"}`}>
                  {weather.code >= 95 && <BrandIcon name="storm" size={14} />}{weatherLabel(weather.code)} {weather.max}°C · {weather.rain}% rain
                </span>
              )}
            </div>
            {!focusDay.parkId && <p className="t-caption text-ink-soft mt-2">No park chosen yet. Tap to plan this day.</p>}
          </Link>
        </Section>
      )}

      <Section title="Deadlines" action={<Link href="/trip/deadlines" className="link t-label">All</Link>}>
        {soon.length === 0 ? <Empty>Nothing due. <Link className="link" href="/trip/deadlines">Add the standard ones</Link></Empty> : (
          <ul className="card divide !py-0">
            {soon.map((d) => {
              const overdue = new Date(d.dueAtUtc) < new Date();
              return (
                <li key={d.id} className="py-3 flex gap-3 items-start">
                  {overdue ? <AlertTriangle size={20} className="text-danger shrink-0 mt-0.5" aria-label="Overdue" /> : <CalendarClock size={20} className="text-gold-700 shrink-0 mt-0.5" aria-hidden />}
                  <div className="min-w-0">
                    <p className="font-bold">{d.title}</p>
                    <p className={`t-caption ${overdue ? "text-danger" : "text-ink-soft"}`}>{fmtInstant(d.dueAtUtc, "Europe/London")} UK</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Coming up" action={<Link href="/trip/reservations" className="link t-label">All</Link>}>
        {reservations.length === 0 ? <Empty>No reservations yet.</Empty> : (
          <ul className="card divide !py-0">
            {reservations.map((r) => (
              <li key={r.id} className="py-3 flex gap-3 items-center">
                <BrandIcon name={r.kind === "lightning_lane" ? "lightning-lane" : r.kind === "dining" ? "quick-service" : "ticket"} className={r.kind === "lightning_lane" ? "text-gold-700" : "text-lagoon"} />
                <div className="min-w-0">
                  <p className="font-bold truncate">{r.venue}</p>
                  <p className="t-caption text-ink-soft">{fmtInstant(r.startsAt, PARK_TZ)}{r.partySize ? ` · ${r.partySize} people` : ""}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {plans.map(({ plan, balance }) => {
        const nightsLeft = Math.max(0, daysBetween(today < trip.startDate ? trip.startDate : today, plan.expiresOn));
        return (
          <Section key={plan.id} title="Dining credits" action={<Link href="/dining" className="link t-label">Log a meal</Link>}>
            <div className="flex gap-3">
              <div className="card flex-1"><p className="t-label text-ink-soft flex items-center gap-1"><BrandIcon name="quick-service" size={16} />Quick service</p>
                <p className="t-display-md text-twilight">{balance.adult.qs.left + balance.child.qs.left}</p>
                <p className="t-caption text-ink-soft">{pace(balance.adult.qs.left + balance.child.qs.left, nightsLeft)} a night left</p></div>
              <div className="card flex-1"><p className="t-label text-ink-soft flex items-center gap-1"><BrandIcon name="snack" size={16} />Snacks</p>
                <p className="t-display-md text-twilight">{balance.adult.snack.left + balance.child.snack.left}</p>
                <p className="t-caption text-ink-soft">use by {fmtDate(plan.expiresOn)}</p></div>
            </div>
          </Section>
        );
      })}
    </>
  );
}
