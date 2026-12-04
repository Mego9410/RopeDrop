"use server";
import { and, asc, eq, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { schema } from "@/db";
import { getContext, requireTrip } from "@/lib/context";
import { eachDay } from "@/lib/time";
import { resolveRule, suggestedDeadlines } from "@/lib/deadlines";
import { grantEntries } from "@/lib/credits";
import { uploadFile } from "@/lib/blob";

const s = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v.trim() !== "" ? v.trim() : null; };
const n = (fd: FormData, k: string) => { const v = s(fd, k); return v == null ? null : Number(v); };
const done = (path = "/") => { revalidatePath("/", "layout"); redirect(path); };

// ---------- Trip ----------
const TripInput = z.object({
  title: z.string().min(1), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  homeAirport: z.string().nullable(), currencyHome: z.string().length(3), currencyTrip: z.string().length(3),
}).refine((t) => t.endDate >= t.startDate, "The trip must end after it starts");

function tripFrom(fd: FormData) {
  return TripInput.safeParse({
    title: s(fd, "title"), startDate: s(fd, "startDate"), endDate: s(fd, "endDate"), homeAirport: s(fd, "homeAirport")?.toUpperCase() ?? null,
    currencyHome: s(fd, "currencyHome") ?? "GBP", currencyTrip: s(fd, "currencyTrip") ?? "USD",
  });
}

async function ensureParkDays(tripId: string, hid: string, start: string, end: string) {
  const { db } = await getContext();
  const days = eachDay(start, end);
  if (days.length > 60) return;
  await db.insert(schema.parkDay).values(days.map((day) => ({ householdId: hid, tripId, day }))).onConflictDoNothing();
}

export async function createTrip(fd: FormData) {
  const { db, hid } = await getContext();
  const t = tripFrom(fd);
  if (!t.success) redirect(`/trip/new?error=${encodeURIComponent(t.error.issues[0].message)}`);
  const [trip] = await db.insert(schema.trip).values({ ...t.data, householdId: hid }).returning();
  await ensureParkDays(trip.id, hid, trip.startDate, trip.endDate);
  (await cookies()).set("rd_trip", trip.id, { path: "/", maxAge: 400 * 86400 });
  done("/trip/travellers?new=1");
}

export async function updateTrip(fd: FormData) {
  const { db, hid, trip } = await requireTrip();
  const t = tripFrom(fd);
  if (!t.success) redirect(`/trip/settings?error=${encodeURIComponent(t.error.issues[0].message)}`);
  await db.update(schema.trip).set({ ...t.data, updatedAt: new Date() }).where(and(eq(schema.trip.id, trip.id), eq(schema.trip.householdId, hid)));
  await ensureParkDays(trip.id, hid, t.data.startDate, t.data.endDate);
  done("/trip");
}

export async function switchTrip(fd: FormData) {
  const { trips } = await getContext();
  const id = s(fd, "tripId");
  if (id && trips.some((t) => t.id === id)) (await cookies()).set("rd_trip", id, { path: "/", maxAge: 400 * 86400 });
  done("/");
}

export async function deleteTrip(fd: FormData) {
  const { db, hid, trip } = await requireTrip();
  if (s(fd, "confirm") !== trip.title) redirect("/trip/settings?error=Type%20the%20trip%20name%20to%20delete%20it");
  await db.delete(schema.trip).where(and(eq(schema.trip.id, trip.id), eq(schema.trip.householdId, hid)));
  (await cookies()).delete("rd_trip");
  done("/");
}

// ---------- Park days ----------
async function ownedDay(dayId: string) {
  const { db, hid, trip } = await requireTrip();
  const [d] = await db.select().from(schema.parkDay).where(and(eq(schema.parkDay.id, dayId), eq(schema.parkDay.householdId, hid), eq(schema.parkDay.tripId, trip.id)));
  if (!d) throw new Error("Day not found");
  return { db, hid, trip, day: d };
}

export async function updateParkDay(fd: FormData) {
  const { db, hid, day } = await ownedDay(String(fd.get("dayId")));
  const parks = ["mk", "epcot", "studios", "ak", "springs", "rest"];
  const park = s(fd, "parkId"); const second = s(fd, "secondParkId");
  const crowd = n(fd, "crowdScore");
  await db.update(schema.parkDay).set({
    parkId: park && parks.includes(park) ? park : null,
    secondParkId: second && parks.includes(second) ? second : null,
    opensAt: s(fd, "opensAt"), closesAt: s(fd, "closesAt"), earlyEntryAt: s(fd, "earlyEntryAt"),
    crowdScore: crowd && crowd >= 1 && crowd <= 10 ? crowd : null,
    transportMode: (s(fd, "transportMode") as any) ?? null,
    notes: s(fd, "notes"), updatedAt: new Date(),
  }).where(and(eq(schema.parkDay.id, day.id), eq(schema.parkDay.householdId, hid)));
  done(`/days/${day.day}`);
}

// ---------- Plan steps ----------
export async function addPlanStep(fd: FormData) {
  const { db, hid, day } = await ownedDay(String(fd.get("dayId")));
  const kind = (s(fd, "kind") ?? "ride") as "ride" | "meal" | "break" | "show" | "travel";
  const attractionId = s(fd, "attractionId");
  const [{ m }] = await db.select({ m: max(schema.planStep.position) }).from(schema.planStep).where(eq(schema.planStep.parkDayId, day.id));
  await db.insert(schema.planStep).values({
    householdId: hid, parkDayId: day.id, position: (m ?? 0) + 1, kind,
    attractionId: kind === "ride" || kind === "show" ? attractionId : null,
    title: s(fd, "title"), targetTime: s(fd, "targetTime"), llWindowStart: s(fd, "llWindowStart"), llWindowEnd: s(fd, "llWindowEnd"),
  });
  done(`/days/${day.day}`);
}

async function ownedStep(stepId: string) {
  const { db, hid } = await requireTrip();
  const [st] = await db.select({ step: schema.planStep, day: schema.parkDay.day }).from(schema.planStep)
    .innerJoin(schema.parkDay, eq(schema.parkDay.id, schema.planStep.parkDayId))
    .where(and(eq(schema.planStep.id, stepId), eq(schema.planStep.householdId, hid)));
  if (!st) throw new Error("Step not found");
  return { db, hid, ...st };
}

export async function setStepStatus(fd: FormData) {
  const { db, step, day } = await ownedStep(String(fd.get("stepId")));
  const status = s(fd, "status") as "planned" | "done" | "skipped";
  await db.update(schema.planStep).set({ status, actualWaitMin: n(fd, "actualWaitMin") ?? step.actualWaitMin, updatedAt: new Date() }).where(eq(schema.planStep.id, step.id));
  done(`/days/${day}`);
}

export async function updatePlanStep(fd: FormData) {
  const { db, step, day } = await ownedStep(String(fd.get("stepId")));
  await db.update(schema.planStep).set({
    title: s(fd, "title"), targetTime: s(fd, "targetTime"), llWindowStart: s(fd, "llWindowStart"), llWindowEnd: s(fd, "llWindowEnd"),
    actualWaitMin: n(fd, "actualWaitMin"), updatedAt: new Date(),
  }).where(eq(schema.planStep.id, step.id));
  done(`/days/${day}`);
}

export async function moveStep(fd: FormData) {
  const { db, step, day } = await ownedStep(String(fd.get("stepId")));
  const dir = s(fd, "dir") === "up" ? -1 : 1;
  const steps = await db.select().from(schema.planStep).where(eq(schema.planStep.parkDayId, step.parkDayId)).orderBy(asc(schema.planStep.position));
  const i = steps.findIndex((x) => x.id === step.id);
  const j = i + dir;
  if (j >= 0 && j < steps.length) {
    [steps[i], steps[j]] = [steps[j], steps[i]];
    for (let k = 0; k < steps.length; k++) {
      if (steps[k].position !== k + 1) await db.update(schema.planStep).set({ position: k + 1 }).where(eq(schema.planStep.id, steps[k].id));
    }
  }
  done(`/days/${day}`);
}

export async function deleteStep(fd: FormData) {
  const { db, step, day } = await ownedStep(String(fd.get("stepId")));
  await db.delete(schema.planStep).where(eq(schema.planStep.id, step.id));
  done(`/days/${day}`);
}

/** Add every must-do for the day's park that the whole party can ride, in rope-drop order. */
export async function autofillMustDos(fd: FormData) {
  const { db, hid, trip, day } = await ownedDay(String(fd.get("dayId")));
  if (!day.parkId) done(`/days/${day.day}`);
  const musts = await db.select({ a: schema.attraction }).from(schema.ridePref)
    .innerJoin(schema.attraction, eq(schema.attraction.id, schema.ridePref.attractionId))
    .where(and(eq(schema.ridePref.tripId, trip.id), eq(schema.ridePref.householdId, hid), eq(schema.ridePref.priority, "must"), eq(schema.attraction.parkId, day.parkId!)));
  const existing = await db.select().from(schema.planStep).where(eq(schema.planStep.parkDayId, day.id));
  const have = new Set(existing.map((x) => x.attractionId));
  // Rope drop the Single Pass headliners (no Multi Pass for them, so the opening queue is the cheapest),
  // then the big rides, then everything else (book Multi Pass for those).
  const rank = (a: { llType: string; minHeightCm: number | null }) => (a.llType === "single" ? 0 : a.minHeightCm ? 1 : 2);
  const order = musts.map((m) => m.a).filter((a) => !have.has(a.id))
    .sort((a, b) => rank(a) - rank(b) || (b.minHeightCm ?? 0) - (a.minHeightCm ?? 0));
  let pos = existing.reduce((m, x) => Math.max(m, x.position), 0);
  if (order.length) {
    await db.insert(schema.planStep).values(order.map((a) => ({ householdId: hid, parkDayId: day.id, position: ++pos, kind: a.kind === "show" ? "show" as const : "ride" as const, attractionId: a.id })));
  }
  done(`/days/${day.day}`);
}

// ---------- Ride preferences ----------
export async function setRidePref(fd: FormData) {
  const { db, hid, trip } = await requireTrip();
  const attractionId = String(fd.get("attractionId"));
  const priority = s(fd, "priority");
  const [a] = await db.select({ id: schema.attraction.id, parkId: schema.attraction.parkId }).from(schema.attraction).where(eq(schema.attraction.id, attractionId));
  if (!a) throw new Error("Attraction not found");
  if (!priority || priority === "clear") {
    await db.delete(schema.ridePref).where(and(eq(schema.ridePref.tripId, trip.id), eq(schema.ridePref.attractionId, a.id), eq(schema.ridePref.householdId, hid)));
  } else {
    await db.insert(schema.ridePref).values({ householdId: hid, tripId: trip.id, attractionId: a.id, priority: priority as "must" | "nice" | "skip" })
      .onConflictDoUpdate({ target: [schema.ridePref.tripId, schema.ridePref.attractionId], set: { priority: priority as "must" | "nice" | "skip" } });
  }
  done(`/rides?park=${a.parkId}`);
}

// ---------- Dining plan & credits ----------
export async function setupDiningPlan(fd: FormData) {
  const { db, hid, trip } = await requireTrip();
  const stayId = String(fd.get("stayId"));
  const [st] = await db.select().from(schema.stay).where(and(eq(schema.stay.id, stayId), eq(schema.stay.householdId, hid), eq(schema.stay.tripId, trip.id)));
  if (!st) redirect("/dining?error=Choose%20a%20stay");
  const nights = n(fd, "nights") ?? 0;
  if (nights < 1) redirect("/dining?error=Nights%20must%20be%201%20or%20more");
  const [plan] = await db.insert(schema.diningPlan).values({
    householdId: hid, stayId: st.id, nights, qsPerNight: n(fd, "qsPerNight") ?? 2, snackPerNight: n(fd, "snackPerNight") ?? 1,
    priceAdultUsd: s(fd, "priceAdultUsd"), priceChildUsd: s(fd, "priceChildUsd"),
    expiresOn: s(fd, "expiresOn") ?? st.checkOut,
  }).returning();
  const travellers = await db.select().from(schema.traveller).where(and(eq(schema.traveller.tripId, trip.id), eq(schema.traveller.householdId, hid)));
  const grants = grantEntries(plan, travellers);
  if (grants.length) await db.insert(schema.creditEntry).values(grants.map((g) => ({ ...g, householdId: hid, diningPlanId: plan.id })));
  done("/dining");
}

export async function deleteDiningPlan(fd: FormData) {
  const { db, hid } = await requireTrip();
  await db.delete(schema.diningPlan).where(and(eq(schema.diningPlan.id, String(fd.get("planId"))), eq(schema.diningPlan.householdId, hid)));
  done("/dining");
}

export async function logMeal(fd: FormData) {
  const { db, hid, trip } = await requireTrip();
  const planId = s(fd, "planId");
  const restaurantId = s(fd, "restaurantId");
  const [meal] = await db.insert(schema.meal).values({
    householdId: hid, tripId: trip.id, restaurantId, parkDayId: s(fd, "parkDayId"), title: s(fd, "title"),
    cashValueUsd: s(fd, "cashValueUsd"), notes: s(fd, "notes"),
    photoBlobUrl: await uploadFile(fd.get("photo"), `meals/${hid}`),
  }).returning();
  if (planId) {
    const [plan] = await db.select().from(schema.diningPlan).where(and(eq(schema.diningPlan.id, planId), eq(schema.diningPlan.householdId, hid)));
    if (plan) {
      const uses: { band: "adult" | "child"; creditType: "qs" | "snack"; delta: number }[] = [];
      for (const band of ["adult", "child"] as const) for (const ct of ["qs", "snack"] as const) {
        const k = n(fd, `${band}_${ct}`) ?? 0;
        if (k > 0) uses.push({ band, creditType: ct, delta: -k });
      }
      if (uses.length) await db.insert(schema.creditEntry).values(uses.map((u) => ({ ...u, householdId: hid, diningPlanId: plan.id, mealId: meal.id })));
    }
  }
  done("/dining");
}

export async function deleteMeal(fd: FormData) {
  const { db, hid } = await requireTrip();
  await db.delete(schema.meal).where(and(eq(schema.meal.id, String(fd.get("mealId"))), eq(schema.meal.householdId, hid)));
  done("/dining");
}

// ---------- Deadlines ----------
async function anchorsFor() {
  const { db, hid, trip } = await requireTrip();
  const stays = await db.select().from(schema.stay).where(and(eq(schema.stay.tripId, trip.id), eq(schema.stay.householdId, hid))).orderBy(asc(schema.stay.checkIn));
  const flights = await db.select().from(schema.flight).where(and(eq(schema.flight.tripId, trip.id), eq(schema.flight.householdId, hid))).orderBy(asc(schema.flight.schedDepUtc));
  const resort = stays.find((x) => x.kind === "disney_resort");
  return { stays, flights, resort, anchors: { trip_start: trip.startDate, resort_check_in: resort?.checkIn, flight_dep: flights[0]?.schedDepUtc } };
}

export async function generateDeadlines() {
  const { db, hid, trip } = await requireTrip();
  const { resort, flights, anchors } = await anchorsFor();
  const days = await db.select().from(schema.parkDay).where(and(eq(schema.parkDay.tripId, trip.id), eq(schema.parkDay.householdId, hid))).orderBy(asc(schema.parkDay.day));
  const parkDays = days.filter((d) => d.parkId && d.parkId !== "rest" && d.parkId !== "springs").map((d) => d.day);
  const existing = await db.select().from(schema.deadline).where(and(eq(schema.deadline.tripId, trip.id), eq(schema.deadline.householdId, hid)));
  const have = new Set(existing.map((d) => d.rule));
  const rows = suggestedDeadlines({ hasDisneyResort: !!resort, adr60plus10: !!resort?.perkAdr60plus10, ll7day: !!resort?.perkLl7day, hasFlight: flights.length > 0, parkDays })
    .filter((x) => !have.has(x.rule))
    .map((x) => ({ ...x, due: resolveRule(x.rule, anchors) }))
    .filter((x) => x.due);
  if (rows.length) await db.insert(schema.deadline).values(rows.map((r) => ({ householdId: hid, tripId: trip.id, title: r.title, rule: r.rule, dueAtUtc: r.due! })));
  // Re-resolve existing rule-based deadlines, in case dates changed.
  for (const d of existing) {
    if (!d.rule || d.done) continue;
    const due = resolveRule(d.rule, anchors);
    if (due && due.getTime() !== new Date(d.dueAtUtc).getTime()) await db.update(schema.deadline).set({ dueAtUtc: due, reminderSentAt: null, updatedAt: new Date() }).where(eq(schema.deadline.id, d.id));
  }
  done("/trip/deadlines");
}

export async function toggleDeadline(fd: FormData) {
  const { db, hid } = await requireTrip();
  await db.update(schema.deadline).set({ done: s(fd, "done") === "1", updatedAt: new Date() })
    .where(and(eq(schema.deadline.id, String(fd.get("id"))), eq(schema.deadline.householdId, hid)));
  done(String(fd.get("_back") ?? "/trip/deadlines"));
}

// ---------- Packing ----------
export async function togglePacked(fd: FormData) {
  const { db, hid } = await requireTrip();
  await db.update(schema.packingItem).set({ packed: s(fd, "packed") === "1", updatedAt: new Date() })
    .where(and(eq(schema.packingItem.id, String(fd.get("id"))), eq(schema.packingItem.householdId, hid)));
  done("/trip/packing");
}

const STARTER_PACKING: [string, string][] = [
  ["Before we go", "Apply for ESTA (every traveller)"], ["Before we go", "Travel insurance"], ["Before we go", "Download My Disney Experience app"],
  ["Before we go", "Link tickets and resort booking in the app"], ["Before we go", "Measure the children's heights in shoes"],
  ["Hand luggage", "Passports"], ["Hand luggage", "Phone chargers and power bank"], ["Hand luggage", "US plug adapters"],
  ["Park bag", "Sun cream"], ["Park bag", "Ponchos"], ["Park bag", "Refillable water bottles"], ["Park bag", "Plasters"],
  ["Park bag", "Autograph book and pen"], ["Suitcase", "Comfortable shoes (worn in)"], ["Suitcase", "Swimwear"], ["Suitcase", "Hats and sunglasses"],
];

export async function addStarterPacking() {
  const { db, hid, trip } = await requireTrip();
  const existing = await db.select({ title: schema.packingItem.title }).from(schema.packingItem).where(and(eq(schema.packingItem.tripId, trip.id), eq(schema.packingItem.householdId, hid)));
  const have = new Set(existing.map((e) => e.title));
  const rows = STARTER_PACKING.filter(([, t]) => !have.has(t)).map(([list, title]) => ({ householdId: hid, tripId: trip.id, list, title }));
  if (rows.length) await db.insert(schema.packingItem).values(rows);
  done("/trip/packing");
}

// ---------- Household ----------
export async function inviteMember(fd: FormData) {
  const { db, hid } = await getContext();
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) redirect("/trip/household?error=Enter%20a%20valid%20email");
  const [existing] = await db.select().from(schema.appUser).where(eq(schema.appUser.email, email.data));
  if (existing && existing.householdId !== hid) redirect("/trip/household?error=That%20person%20already%20belongs%20to%20another%20family");
  if (!existing) await db.insert(schema.appUser).values({ householdId: hid, email: email.data, name: s(fd, "name") });
  done("/trip/household?invited=1");
}

export async function updateHousehold(fd: FormData) {
  const { db, hid, session } = await getContext();
  const name = s(fd, "householdName");
  if (name) await db.update(schema.household).set({ name }).where(eq(schema.household.id, hid));
  await db.update(schema.appUser).set({ name: s(fd, "myName") }).where(and(eq(schema.appUser.id, session.userId), eq(schema.appUser.householdId, hid)));
  done("/trip/household");
}

export async function removeMember(fd: FormData) {
  const { db, hid, session } = await getContext();
  const id = String(fd.get("userId"));
  if (id === session.userId) redirect("/trip/household?error=You%20can%27t%20remove%20yourself");
  await db.delete(schema.appUser).where(and(eq(schema.appUser.id, id), eq(schema.appUser.householdId, hid)));
  done("/trip/household");
}

// ---------- Uploads: documents, memories, stay photos ----------
export async function addDocument(fd: FormData) {
  const { db, hid, trip } = await requireTrip();
  const title = s(fd, "title");
  if (!title) redirect("/trip/documents?error=Give%20the%20document%20a%20title");
  const travellerId = s(fd, "travellerId");
  if (travellerId) {
    const [t] = await db.select().from(schema.traveller).where(and(eq(schema.traveller.id, travellerId), eq(schema.traveller.householdId, hid)));
    if (!t) throw new Error("Traveller not found");
  }
  const blobUrl = await uploadFile(fd.get("file"), `documents/${hid}`);
  await db.insert(schema.document).values({
    householdId: hid, tripId: trip.id, travellerId, kind: s(fd, "kind") ?? "other", title, blobUrl,
    expiresOn: s(fd, "expiresOn"), offlinePinned: fd.get("offlinePinned") === "on",
  });
  done("/trip/documents");
}

export async function deleteDocument(fd: FormData) {
  const { db, hid } = await requireTrip();
  await db.delete(schema.document).where(and(eq(schema.document.id, String(fd.get("id"))), eq(schema.document.householdId, hid)));
  done("/trip/documents");
}

export async function addMemory(fd: FormData) {
  const { db, hid } = await requireTrip();
  const parkDayId = s(fd, "parkDayId");
  if (parkDayId) await ownedDay(parkDayId);
  const blobUrl = await uploadFile(fd.get("photo"), `memories/${hid}`);
  if (!blobUrl) redirect("/trip/memories?error=Choose%20a%20photo");
  await db.insert(schema.memory).values({ householdId: hid, parkDayId, blobUrl, caption: s(fd, "caption") });
  done(String(fd.get("_back") ?? "/trip/memories"));
}

export async function deleteMemory(fd: FormData) {
  const { db, hid } = await requireTrip();
  await db.delete(schema.memory).where(and(eq(schema.memory.id, String(fd.get("id"))), eq(schema.memory.householdId, hid)));
  done("/trip/memories");
}

export async function setStayPhoto(fd: FormData) {
  const { db, hid } = await requireTrip();
  const url = await uploadFile(fd.get("photo"), `stays/${hid}`);
  if (url) await db.update(schema.stay).set({ photoBlobUrl: url, updatedAt: new Date() }).where(and(eq(schema.stay.id, String(fd.get("stayId"))), eq(schema.stay.householdId, hid)));
  done("/trip/stays");
}

// ---------- Budget FX ----------
export async function refreshFx() {
  const { db, hid, trip } = await requireTrip();
  const items = await db.select().from(schema.budgetItem).where(and(eq(schema.budgetItem.tripId, trip.id), eq(schema.budgetItem.householdId, hid)));
  const currencies = [...new Set(items.map((i) => i.currency).filter((c) => c !== trip.currencyHome))];
  const { fxRate } = await import("@/lib/live");
  for (const c of currencies) {
    const rate = await fxRate(c, trip.currencyHome);
    if (rate) await db.update(schema.budgetItem).set({ fxRate: rate.toFixed(6) })
      .where(and(eq(schema.budgetItem.tripId, trip.id), eq(schema.budgetItem.householdId, hid), eq(schema.budgetItem.currency, c), eq(schema.budgetItem.paid, false)));
  }
  // Items in the home currency always convert at 1.
  await db.update(schema.budgetItem).set({ fxRate: "1" }).where(and(eq(schema.budgetItem.tripId, trip.id), eq(schema.budgetItem.householdId, hid), eq(schema.budgetItem.currency, trip.currencyHome)));
  done("/trip/budget");
}

export async function markPaid(fd: FormData) {
  const { db, hid, session, trip } = await requireTrip();
  const paid = s(fd, "paid") === "1";
  const id = String(fd.get("id"));
  const [item] = await db.select().from(schema.budgetItem).where(and(eq(schema.budgetItem.id, id), eq(schema.budgetItem.householdId, hid)));
  if (!item) throw new Error("Not found");
  let fx = item.fxRate;
  if (paid && !fx) {
    const { fxRate } = await import("@/lib/live");
    const r = item.currency === trip.currencyHome ? 1 : await fxRate(item.currency, trip.currencyHome);
    fx = r ? r.toFixed(6) : null;
  }
  await db.update(schema.budgetItem).set({ paid, paidBy: paid ? session.userId : null, fxRate: fx, updatedAt: new Date() }).where(eq(schema.budgetItem.id, id));
  done("/trip/budget");
}

