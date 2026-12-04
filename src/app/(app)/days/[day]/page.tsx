import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Check, SkipForward, Trash2, Sparkles, Coffee, Car, Users } from "lucide-react";
import { requireTrip, travellersFor } from "@/lib/context";
import { schema } from "@/db";
import { parkDays } from "@/lib/queries";
import { PageHeader, ParkTag, Section, Empty, Field } from "@/components/ui";
import { BrandIcon } from "@/components/brand-icon";
import { addDays, fmtDate, fmtInstant, fmtTime, todayIn, zonedToUtc, daysBetween, PARK_TZ } from "@/lib/time";
import { PARKS, eligibility, parkById } from "@/lib/rides";
import { forecast, liveWaits, normalise, parkHours, weatherLabel } from "@/lib/live";
import { addPlanStep, autofillMustDos, deleteStep, moveStep, setStepStatus, updateParkDay, updatePlanStep, addMemory } from "@/actions/trip";

export const dynamic = "force-dynamic";

const TRANSPORT: Record<string, { label: string; icon: React.ReactNode }> = {
  bus: { label: "Bus", icon: <BrandIcon name="bus" size={14} /> }, boat: { label: "Boat", icon: <BrandIcon name="boat" size={14} /> },
  car: { label: "Car", icon: <Car size={14} aria-hidden /> }, walk: { label: "Walk", icon: null }, skyliner: { label: "Skyliner", icon: null }, monorail: { label: "Monorail", icon: null },
};
const KIND_ICON: Record<string, React.ReactNode> = {
  ride: <BrandIcon name="height" size={18} />, show: <BrandIcon name="fireworks" size={18} />, meal: <BrandIcon name="quick-service" size={18} />,
  break: <Coffee size={18} aria-hidden />, travel: <BrandIcon name="bus" size={18} />,
};

export async function generateMetadata({ params }: { params: Promise<{ day: string }> }) {
  return { title: fmtDate((await params).day) };
}

export default async function DayPage({ params }: { params: Promise<{ day: string }> }) {
  const { day: date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const { db, hid, trip } = await requireTrip();
  const days = await parkDays(db, hid, trip.id);
  const idx = days.findIndex((d) => d.day === date);
  if (idx < 0) notFound();
  const day = days[idx];
  const today = todayIn(PARK_TZ);
  const isToday = date === today;

  const [steps, travellers, prefs, reservations, memories] = await Promise.all([
    db.select({ s: schema.planStep, a: schema.attraction }).from(schema.planStep)
      .leftJoin(schema.attraction, eq(schema.attraction.id, schema.planStep.attractionId))
      .where(and(eq(schema.planStep.parkDayId, day.id), eq(schema.planStep.householdId, hid))).orderBy(asc(schema.planStep.position)),
    travellersFor(trip.id, hid),
    db.select().from(schema.ridePref).where(and(eq(schema.ridePref.tripId, trip.id), eq(schema.ridePref.householdId, hid))),
    db.select().from(schema.reservation).where(and(eq(schema.reservation.tripId, trip.id), eq(schema.reservation.householdId, hid),
      gte(schema.reservation.startsAt, zonedToUtc(date, "00:00", PARK_TZ)), lt(schema.reservation.startsAt, zonedToUtc(addDays(date, 1), "00:00", PARK_TZ)))).orderBy(asc(schema.reservation.startsAt)),
    db.select().from(schema.memory).where(and(eq(schema.memory.parkDayId, day.id), eq(schema.memory.householdId, hid))),
  ]);
  const parkIds = [day.parkId, day.secondParkId].filter((p): p is string => !!p && p !== "rest");
  const attractions = parkIds.length ? (await db.select().from(schema.attraction).orderBy(asc(schema.attraction.name))).filter((a) => parkIds.includes(a.parkId)) : [];
  const prefOf = (id: string) => prefs.find((p) => p.attractionId === id)?.priority;
  const inDays = daysBetween(today, date);
  const [weather, hours, waits] = await Promise.all([
    inDays >= 0 && inDays <= 14 ? forecast(date) : null,
    day.parkId && !day.opensAt && inDays >= 0 ? parkHours(day.parkId, date) : null,
    isToday ? Promise.all(parkIds.map(liveWaits)).then((ms) => ms.reduce((a, m) => new Map([...a, ...m]), new Map())) : null,
  ]);
  const live = (a: typeof attractions[number] | null) => (a && waits ? waits.get(a.extId ?? "") ?? waits.get(normalise(a.name)) : undefined);
  const prev = days[idx - 1], next = days[idx + 1];
  const done = steps.filter((x) => x.s.status === "done").length;

  return (
    <>
      <PageHeader title={fmtDate(date, { weekday: "long", day: "numeric", month: "long" })} kicker={`Day ${idx + 1} of ${days.length}`} back="/days" />

      <div className="flex items-center justify-between -mt-3 mb-4">
        {prev ? <Link href={`/days/${prev.day}`} className="link t-label inline-flex items-center"><ChevronLeft size={16} aria-hidden />{fmtDate(prev.day, { weekday: "short" })}</Link> : <span />}
        {next ? <Link href={`/days/${next.day}`} className="link t-label inline-flex items-center">{fmtDate(next.day, { weekday: "short" })}<ChevronRight size={16} aria-hidden /></Link> : <span />}
      </div>

      <section className="hero !p-5 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <ParkTag parkId={day.parkId} />
          {day.secondParkId && <><span className="t-caption text-sand-200">then</span><ParkTag parkId={day.secondParkId} /></>}
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {day.earlyEntryAt && <span className="chip bg-coral text-sand-50"><BrandIcon name="early-entry" size={14} />Early Entry {fmtTime(day.earlyEntryAt)}</span>}
          {day.opensAt && <span className="chip bg-twilight-600 text-sand-50">Open {fmtTime(day.opensAt)}–{fmtTime(day.closesAt)}</span>}
          {day.crowdScore && <span className="chip bg-twilight-600 text-sand-50"><Users size={14} aria-hidden />Crowds {day.crowdScore}/10</span>}
          {day.transportMode && <span className="chip bg-twilight-600 text-sand-50">{TRANSPORT[day.transportMode]?.icon}{TRANSPORT[day.transportMode]?.label}</span>}
          {weather && <span className={`chip ${weather.code >= 95 ? "bg-danger" : "bg-twilight-600"} text-sand-50`}>{weather.code >= 95 && <BrandIcon name="storm" size={14} />}{weatherLabel(weather.code)} {weather.min}–{weather.max}°C · {weather.rain}% rain</span>}
        </div>
        {steps.length > 0 && <p className="t-caption text-sand-200 mt-3">{done} of {steps.length} done</p>}
        {day.notes && <p className="mt-3 text-sand-100 whitespace-pre-line">{day.notes}</p>}
      </section>

      <details className="mb-6" open={!day.parkId}>
        <summary className="btn btn-ghost w-full">{day.parkId ? "Change park, hours or notes" : "Choose a park for this day"}</summary>
        <form action={updateParkDay} className="card mt-3 grid grid-cols-2 gap-3">
          <input type="hidden" name="dayId" value={day.id} />
          <Field label="Park"><select className="input" name="parkId" defaultValue={day.parkId ?? ""}><option value="">Not decided</option>{PARKS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Hopping to"><select className="input" name="secondParkId" defaultValue={day.secondParkId ?? ""}><option value="">No hop</option>{PARKS.filter((p) => p.id !== "rest").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Opens"><input className="input" type="time" name="opensAt" defaultValue={fmtTime(day.opensAt) || hours?.opensAt || ""} /></Field>
          <Field label="Closes"><input className="input" type="time" name="closesAt" defaultValue={fmtTime(day.closesAt) || hours?.closesAt || ""} /></Field>
          <Field label="Early Entry"><input className="input" type="time" name="earlyEntryAt" defaultValue={fmtTime(day.earlyEntryAt) || hours?.earlyEntryAt || ""} /></Field>
          <Field label="Crowds (1–10)"><input className="input" type="number" min={1} max={10} name="crowdScore" defaultValue={day.crowdScore ?? ""} /></Field>
          <div className="col-span-2"><Field label="Getting there"><select className="input" name="transportMode" defaultValue={day.transportMode ?? ""}><option value="">—</option>{Object.entries(TRANSPORT).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field></div>
          <div className="col-span-2"><Field label="Notes"><textarea className="input" rows={3} name="notes" defaultValue={day.notes ?? ""} /></Field></div>
          {hours && !day.opensAt && <p className="col-span-2 t-caption text-lagoon">Hours filled in from the published park schedule. Check them in the Disney app.</p>}
          <div className="col-span-2 flex justify-end"><button className="btn btn-sm">Save day</button></div>
        </form>
      </details>

      {reservations.length > 0 && (
        <Section title="Booked">
          <ul className="card !p-0 divide">
            {reservations.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <BrandIcon name={r.kind === "lightning_lane" ? "lightning-lane" : r.kind === "dining" ? "quick-service" : "ticket"} className={r.kind === "lightning_lane" ? "text-gold-700" : "text-lagoon"} />
                <div className="flex-1 min-w-0"><p className="font-bold truncate">{r.venue}</p><p className="t-caption text-ink-soft">{fmtInstant(r.startsAt, PARK_TZ, { hour: "2-digit", minute: "2-digit" })}{r.endsAt ? `–${fmtInstant(r.endsAt, PARK_TZ, { hour: "2-digit", minute: "2-digit" })}` : ""}{r.confirmation ? ` · #${r.confirmation}` : ""}</p></div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Plan" action={day.parkId && day.parkId !== "rest" ? (
        <form action={autofillMustDos}><input type="hidden" name="dayId" value={day.id} /><button className="link t-label inline-flex items-center gap-1"><Sparkles size={14} aria-hidden />Add must-dos</button></form>
      ) : undefined}>
        {steps.length === 0 ? <Empty>{day.parkId ? "Nothing planned yet. Add must-dos, or build the day step by step." : "Choose a park first."}</Empty> : (
          <ol className="flex flex-col gap-2">
            {steps.map(({ s, a }, i) => {
              const el = a ? eligibility(a.minHeightCm, travellers) : null;
              const w = live(a);
              const name = a?.name ?? s.title ?? s.kind;
              return (
                <li key={s.id} className={`card !py-3 ${s.status !== "planned" ? "opacity-60" : ""}`}>
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 ${s.kind === "ride" ? "text-lagoon" : "text-gold-700"}`}>{KIND_ICON[s.kind]}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`font-bold ${s.status === "skipped" ? "line-through" : ""}`}>{name}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1 items-center">
                        {s.targetTime && <span className="t-caption text-ink-soft">{fmtTime(s.targetTime)}</span>}
                        {i === 0 && s.kind === "ride" && (day.earlyEntryAt || day.opensAt) && s.status === "planned" && <span className="chip bg-coral text-sand-50 !text-[11px]">Rope drop</span>}
                        {s.llWindowStart && <span className="chip bg-gold text-ink !text-[11px]"><BrandIcon name="lightning-lane" size={12} />{fmtTime(s.llWindowStart)}–{fmtTime(s.llWindowEnd)}</span>}
                        {a && prefOf(a.id) === "must" && <span className="chip bg-twilight text-sand-50 !text-[11px]">Must do</span>}
                        {w && <span className={`chip !text-[11px] ${w.status !== "OPERATING" ? "bg-danger text-sand-50" : (w.wait ?? 0) >= 60 ? "bg-gold text-ink" : "bg-jungle text-sand-50"}`}>{w.status !== "OPERATING" ? w.status.toLowerCase() : `${w.wait ?? "–"} min now`}</span>}
                        {s.status === "done" && s.actualWaitMin != null && <span className="t-caption text-ink-soft">waited {s.actualWaitMin} min</span>}
                      </div>
                      {el && !el.all && (
                        <p className="t-caption text-gold-700 mt-1 flex items-center gap-1">
                          {a?.riderSwitch && <BrandIcon name="rider-switch" size={14} />}
                          {el.cannot.length > 0 && `${el.cannot.join(", ")} too short (${a!.minHeightCm} cm).`}
                          {el.unknown.length > 0 && ` Measure ${el.unknown.join(", ")}.`}
                          {a?.riderSwitch && el.cannot.length > 0 && " Use Rider Switch."}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 mt-2">
                    {s.status === "planned" ? (
                      <>
                        <form action={setStepStatus} className="flex items-center gap-1">
                          <input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="status" value="done" />
                          {s.kind === "ride" && <input name="actualWaitMin" type="number" min={0} inputMode="numeric" placeholder="wait" aria-label="Minutes waited" className="input !min-h-9 !w-16 !px-2 !py-1 text-sm" />}
                          <button className="btn btn-sm !px-3" aria-label={`Done: ${name}`}><Check size={16} aria-hidden />Done</button>
                        </form>
                        <form action={setStepStatus}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="status" value="skipped" /><button className="btn btn-sm btn-ghost !px-3" aria-label={`Skip ${name}`}><SkipForward size={16} aria-hidden /></button></form>
                      </>
                    ) : (
                      <form action={setStepStatus}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="status" value="planned" /><button className="btn btn-sm btn-ghost !px-3">Undo</button></form>
                    )}
                    <span className="flex-1" />
                    <form action={moveStep}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="dir" value="up" /><button disabled={i === 0} className="p-2 disabled:opacity-30" aria-label={`Move ${name} earlier`}><ArrowUp size={18} aria-hidden /></button></form>
                    <form action={moveStep}><input type="hidden" name="stepId" value={s.id} /><input type="hidden" name="dir" value="down" /><button disabled={i === steps.length - 1} className="p-2 disabled:opacity-30" aria-label={`Move ${name} later`}><ArrowDown size={18} aria-hidden /></button></form>
                    <form action={deleteStep}><input type="hidden" name="stepId" value={s.id} /><button className="p-2 text-danger" aria-label={`Remove ${name}`}><Trash2 size={18} aria-hidden /></button></form>
                  </div>
                  <details className="mt-1">
                    <summary className="link t-caption">Time and Lightning Lane</summary>
                    <form action={updatePlanStep} className="grid grid-cols-3 gap-2 mt-2">
                      <input type="hidden" name="stepId" value={s.id} />
                      {!a && <div className="col-span-3"><Field label="Title"><input className="input" name="title" defaultValue={s.title ?? ""} /></Field></div>}
                      {a && <input type="hidden" name="title" value={s.title ?? ""} />}
                      <Field label="Aim for"><input className="input" type="time" name="targetTime" defaultValue={fmtTime(s.targetTime)} /></Field>
                      <Field label="LL from"><input className="input" type="time" name="llWindowStart" defaultValue={fmtTime(s.llWindowStart)} /></Field>
                      <Field label="LL until"><input className="input" type="time" name="llWindowEnd" defaultValue={fmtTime(s.llWindowEnd)} /></Field>
                      <input type="hidden" name="actualWaitMin" value={s.actualWaitMin ?? ""} />
                      <div className="col-span-3 flex justify-end"><button className="btn btn-sm">Save</button></div>
                    </form>
                  </details>
                </li>
              );
            })}
          </ol>
        )}

        <details className="mt-3">
          <summary className="btn btn-ghost w-full">Add a step</summary>
          <form action={addPlanStep} className="card mt-3 grid grid-cols-2 gap-3">
            <input type="hidden" name="dayId" value={day.id} />
            <Field label="Type"><select className="input" name="kind" defaultValue="ride"><option value="ride">Ride</option><option value="show">Show</option><option value="meal">Meal</option><option value="break">Break</option><option value="travel">Travel</option></select></Field>
            <Field label="Aim for"><input className="input" type="time" name="targetTime" /></Field>
            <div className="col-span-2"><Field label="Ride or show">
              <select className="input" name="attractionId" defaultValue="">
                <option value="">— (meal, break or travel)</option>
                {parkIds.map((p) => (
                  <optgroup key={p} label={parkById(p)?.name}>
                    {attractions.filter((a) => a.parkId === p && prefOf(a.id) !== "skip").sort((x, y) => (prefOf(y.id) === "must" ? 1 : 0) - (prefOf(x.id) === "must" ? 1 : 0)).map((a) => (
                      <option key={a.id} value={a.id}>{prefOf(a.id) === "must" ? "★ " : ""}{a.name}{a.minHeightCm ? ` (${a.minHeightCm} cm)` : ""}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field></div>
            <div className="col-span-2"><Field label="Title (for meals, breaks, travel)"><input className="input" name="title" placeholder="Pool time at the hotel" /></Field></div>
            <Field label="Lightning Lane from"><input className="input" type="time" name="llWindowStart" /></Field>
            <Field label="until"><input className="input" type="time" name="llWindowEnd" /></Field>
            <div className="col-span-2 flex justify-end"><button className="btn btn-sm">Add</button></div>
          </form>
        </details>
      </Section>

      <Section title="Memories" action={memories.length ? <Link href="/trip/memories" className="link t-label">All</Link> : undefined}>
        {memories.length > 0 && (
          <ul className="grid grid-cols-3 gap-2 mb-3">
            {memories.map((m) => <li key={m.id}><img src={m.blobUrl} alt={m.caption ?? ""} className="w-full aspect-square object-cover rounded-[8px]" loading="lazy" /></li>)}
          </ul>
        )}
        <form action={addMemory} className="card flex gap-2 items-center">
          <input type="hidden" name="parkDayId" value={day.id} /><input type="hidden" name="_back" value={`/days/${date}`} />
          <input type="file" name="photo" accept="image/*" required className="text-sm flex-1 min-w-0" aria-label="Photo" />
          <input type="hidden" name="caption" value="" />
          <button className="btn btn-sm">Add photo</button>
        </form>
      </Section>
    </>
  );
}
