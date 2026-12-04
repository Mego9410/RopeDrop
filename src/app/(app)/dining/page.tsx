import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { Trash2 } from "lucide-react";
import { requireTrip, travellersFor } from "@/lib/context";
import { schema } from "@/db";
import { diningPlans, parkDays, upcomingReservations } from "@/lib/queries";
import { PageHeader, Section, Empty, Field, Stat } from "@/components/ui";
import { ErrorNote } from "@/components/entity-form";
import { BrandIcon } from "@/components/brand-icon";
import { daysBetween, fmtDate, fmtInstant, todayIn, PARK_TZ } from "@/lib/time";
import { pace } from "@/lib/credits";
import { PARKS, parkById } from "@/lib/rides";
import { deleteDiningPlan, deleteMeal, logMeal, setupDiningPlan } from "@/actions/trip";

export const metadata = { title: "Dining" };
export const dynamic = "force-dynamic";

const usd = (v: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v);

export default async function Dining({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { db, hid, trip } = await requireTrip();
  const today = todayIn(PARK_TZ);
  const [plans, stays, travellers, restaurants, meals, days, dining] = await Promise.all([
    diningPlans(db, hid, trip.id),
    db.select().from(schema.stay).where(and(eq(schema.stay.tripId, trip.id), eq(schema.stay.householdId, hid))).orderBy(asc(schema.stay.checkIn)),
    travellersFor(trip.id, hid),
    db.select().from(schema.restaurant).orderBy(asc(schema.restaurant.name)),
    db.select({ m: schema.meal, r: schema.restaurant }).from(schema.meal).leftJoin(schema.restaurant, eq(schema.restaurant.id, schema.meal.restaurantId))
      .where(and(eq(schema.meal.tripId, trip.id), eq(schema.meal.householdId, hid))).orderBy(desc(schema.meal.eatenAt)),
    parkDays(db, hid, trip.id),
    upcomingReservations(db, hid, trip.id).then((r) => r.filter((x) => x.kind === "dining").slice(0, 5)),
  ]);
  const plan = plans[0];
  const credits = plan ? await db.select().from(schema.creditEntry).where(and(eq(schema.creditEntry.diningPlanId, plan.plan.id), eq(schema.creditEntry.householdId, hid))) : [];
  const usedFor = (mealId: string) => credits.filter((c) => c.mealId === mealId);
  const adults = travellers.filter((t) => t.diningBand === "adult").length, children = travellers.filter((t) => t.diningBand === "child").length;
  const planCost = plan ? plan.plan.nights * (adults * Number(plan.plan.priceAdultUsd ?? 0) + children * Number(plan.plan.priceChildUsd ?? 0)) : 0;
  const value = meals.filter((x) => usedFor(x.m.id).length > 0).reduce((s, x) => s + Number(x.m.cashValueUsd ?? 0), 0);
  const nightsLeft = plan ? Math.max(0, daysBetween(today < plan.stay.checkIn ? plan.stay.checkIn : today, plan.plan.expiresOn)) : 0;
  const expiresToday = plan && plan.plan.expiresOn === today;
  const resortStays = stays.filter((s) => s.kind === "disney_resort");
  const todayDay = days.find((d) => d.day === today);

  return (
    <>
      <PageHeader title="Dining" />
      <ErrorNote error={error} />

      {!plan ? (
        <Section title="Dining plan">
          {stays.length === 0 ? <Empty>Add your stay first, then set up the dining plan here.</Empty> : (
            <details open>
              <summary className="t-caption text-ink-soft mb-2">Set up the Quick-Service Dining Plan to track credits. Each adult and child (3–9) gets credits per night; under-3s get none.</summary>
              <form action={setupDiningPlan} className="card grid grid-cols-2 gap-3">
                <div className="col-span-2"><Field label="Stay"><select className="input" name="stayId">{(resortStays.length ? resortStays : stays).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field></div>
                <Field label="Nights"><input className="input" type="number" name="nights" min={1} required defaultValue={(resortStays[0] ?? stays[0]) ? daysBetween((resortStays[0] ?? stays[0]).checkIn, (resortStays[0] ?? stays[0]).checkOut) : ""} /></Field>
                <Field label="Credits expire"><input className="input" type="date" name="expiresOn" defaultValue={(resortStays[0] ?? stays[0])?.checkOut} /></Field>
                <Field label="Quick service a night"><input className="input" type="number" name="qsPerNight" min={0} defaultValue={2} /></Field>
                <Field label="Snacks a night"><input className="input" type="number" name="snackPerNight" min={0} defaultValue={1} /></Field>
                <Field label="Adult price a night ($)"><input className="input" type="number" step="0.01" name="priceAdultUsd" /></Field>
                <Field label="Child price a night ($)"><input className="input" type="number" step="0.01" name="priceChildUsd" /></Field>
                <p className="col-span-2 t-caption text-ink-soft">Grants credits for {adults} adult{adults === 1 ? "" : "s"} and {children} child{children === 1 ? "" : "ren"} from your traveller list{travellers.length === 0 ? " (add travellers first)" : ""}.</p>
                <div className="col-span-2 flex justify-end"><button className="btn btn-sm">Start plan</button></div>
              </form>
            </details>
          )}
        </Section>
      ) : (
        <>
          {expiresToday && <p role="alert" className="card !bg-danger text-sand-50 mb-4 font-bold">Credits expire tonight. Use them up!</p>}
          <section className="hero !p-5 mb-4">
            <p className="t-label text-gold uppercase tracking-wider">Credits left</p>
            <div className="grid grid-cols-2 gap-4 mt-3">
              {(["adult", "child"] as const).filter((b) => plan.balance[b].qs.granted > 0).map((b) => (
                <div key={b}>
                  <p className="t-caption text-sand-200 capitalize">{b}</p>
                  <p className="flex items-baseline gap-2"><span className="t-numeral text-gold !text-5xl">{plan.balance[b].qs.left}</span><BrandIcon name="quick-service" size={18} className="text-sand-200" aria-label="quick service" /></p>
                  <p className="flex items-baseline gap-2"><span className="t-display-md">{plan.balance[b].snack.left}</span><span className="t-caption text-sand-200">snacks</span></p>
                </div>
              ))}
            </div>
            <p className="t-caption text-sand-200 mt-3">
              {nightsLeft > 0 ? `${pace(plan.balance.adult.qs.left + plan.balance.child.qs.left, nightsLeft)} quick-service a night for ${nightsLeft} more night${nightsLeft === 1 ? "" : "s"}` : "Plan finished"} · expires {fmtDate(plan.plan.expiresOn)}
              {plan.balance.mug > 0 && <> · <BrandIcon name="mug" size={12} className="inline" /> {plan.balance.mug} refillable mug{plan.balance.mug === 1 ? "" : "s"}</>}
            </p>
          </section>
          {planCost > 0 && (
            <div className="flex gap-3 mb-6">
              <Stat label="Plan cost" value={usd(planCost)} />
              <Stat label="Menu value eaten" value={usd(value)} sub={value >= planCost ? "Plan has paid off" : `${usd(planCost - value)} to break even`} />
            </div>
          )}

          <Section title="Log a meal">
            <form action={logMeal} className="card grid grid-cols-2 gap-3">
              <input type="hidden" name="planId" value={plan.plan.id} />
              <div className="col-span-2"><Field label="Where">
                <select className="input" name="restaurantId" defaultValue="">
                  <option value="">Somewhere else</option>
                  {PARKS.map((p) => {
                    const rs = restaurants.filter((r) => r.parkId === p.id);
                    return rs.length ? <optgroup key={p.id} label={p.name}>{rs.map((r) => <option key={r.id} value={r.id}>{r.name}{r.acceptsPlan ? "" : " (no plan)"}{r.mobileOrder ? " · mobile order" : ""}</option>)}</optgroup> : null;
                  })}
                  {restaurants.some((r) => !r.parkId) && <optgroup label="Resorts and elsewhere">{restaurants.filter((r) => !r.parkId).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>}
                </select>
              </Field></div>
              <div className="col-span-2"><Field label="What we had"><input className="input" name="title" placeholder="Burgers and a Mickey pretzel" /></Field></div>
              {(["adult", "child"] as const).filter((b) => plan.balance[b].qs.granted > 0).flatMap((b) => [
                <Field key={`${b}qs`} label={`${b === "adult" ? "Adult" : "Child"} quick service`}><input className="input" type="number" min={0} max={20} name={`${b}_qs`} defaultValue={0} inputMode="numeric" /></Field>,
                <Field key={`${b}sn`} label={`${b === "adult" ? "Adult" : "Child"} snacks`}><input className="input" type="number" min={0} max={20} name={`${b}_snack`} defaultValue={0} inputMode="numeric" /></Field>,
              ])}
              <Field label="Menu price ($)"><input className="input" type="number" step="0.01" name="cashValueUsd" inputMode="decimal" /></Field>
              <Field label="Day"><select className="input" name="parkDayId" defaultValue={todayDay?.id ?? ""}><option value="">—</option>{days.map((d) => <option key={d.id} value={d.id}>{fmtDate(d.day)}</option>)}</select></Field>
              <div className="col-span-2"><Field label="Photo"><input type="file" name="photo" accept="image/*" className="text-sm" /></Field></div>
              <div className="col-span-2 flex justify-end"><button className="btn btn-sm">Log meal</button></div>
            </form>
          </Section>
        </>
      )}

      <Section title="Dining reservations" action={<Link href="/trip/reservations" className="link t-label">Manage</Link>}>
        {dining.length === 0 ? <Empty>No upcoming table-service bookings.</Empty> : (
          <ul className="card !p-0 divide">
            {dining.map((r) => (
              <li key={r.id} className="px-4 py-3"><p className="font-bold">{r.venue}</p><p className="t-caption text-ink-soft">{fmtInstant(r.startsAt, PARK_TZ)}{r.partySize ? ` · ${r.partySize}` : ""}{r.confirmation ? ` · #${r.confirmation}` : ""}</p></li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Meals">
        {meals.length === 0 ? <Empty>Meals you log show here, with the credits they used.</Empty> : (
          <ul className="flex flex-col gap-2">
            {meals.map(({ m, r }) => {
              const used = usedFor(m.id);
              return (
                <li key={m.id} className="card !py-3 flex gap-3">
                  {m.photoBlobUrl && <img src={m.photoBlobUrl} alt="" className="size-16 rounded-[8px] object-cover shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">{r?.name ?? m.title ?? "Meal"}</p>
                    {r && m.title && <p className="t-caption">{m.title}</p>}
                    <p className="t-caption text-ink-soft">{fmtInstant(m.eatenAt, PARK_TZ)}{r?.parkId ? ` · ${parkById(r.parkId)?.short}` : ""}{m.cashValueUsd ? ` · ${usd(Number(m.cashValueUsd))}` : ""}</p>
                    {used.length > 0 && <p className="t-caption text-lagoon">{used.map((c) => `${-c.delta} ${c.band} ${c.creditType === "qs" ? "QS" : c.creditType}`).join(", ")}</p>}
                  </div>
                  <form action={deleteMeal}><input type="hidden" name="mealId" value={m.id} /><button className="p-2 text-danger" aria-label="Delete meal and give credits back"><Trash2 size={18} aria-hidden /></button></form>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      {plan && (
        <details className="mt-6">
          <summary className="t-caption text-ink-soft">Remove the dining plan</summary>
          <form action={deleteDiningPlan} className="mt-2"><input type="hidden" name="planId" value={plan.plan.id} /><button className="btn btn-sm btn-danger">Remove plan and its credit history</button></form>
        </details>
      )}
    </>
  );
}
