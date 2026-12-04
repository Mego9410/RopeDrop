import "server-only";
import { and, asc, eq, gte } from "drizzle-orm";
import { schema, type DB } from "@/db";
import { balances, type Entry } from "./credits";

export async function parkDays(db: DB, hid: string, tripId: string) {
  return db.select().from(schema.parkDay).where(and(eq(schema.parkDay.tripId, tripId), eq(schema.parkDay.householdId, hid))).orderBy(asc(schema.parkDay.day));
}

export async function upcomingReservations(db: DB, hid: string, tripId: string, from = new Date(), limit = 50) {
  return db.select().from(schema.reservation)
    .where(and(eq(schema.reservation.tripId, tripId), eq(schema.reservation.householdId, hid), gte(schema.reservation.startsAt, from)))
    .orderBy(asc(schema.reservation.startsAt)).limit(limit);
}

export async function openDeadlines(db: DB, hid: string, tripId: string) {
  return db.select().from(schema.deadline)
    .where(and(eq(schema.deadline.tripId, tripId), eq(schema.deadline.householdId, hid), eq(schema.deadline.done, false)))
    .orderBy(asc(schema.deadline.dueAtUtc));
}

/** Dining plans for the trip's stays, with ledger balances. */
export async function diningPlans(db: DB, hid: string, tripId: string) {
  const plans = await db.select({ plan: schema.diningPlan, stay: schema.stay }).from(schema.diningPlan)
    .innerJoin(schema.stay, eq(schema.stay.id, schema.diningPlan.stayId))
    .where(and(eq(schema.stay.tripId, tripId), eq(schema.diningPlan.householdId, hid)));
  const out = [];
  for (const p of plans) {
    const entries = await db.select().from(schema.creditEntry).where(and(eq(schema.creditEntry.diningPlanId, p.plan.id), eq(schema.creditEntry.householdId, hid)));
    out.push({ ...p, entries, balance: balances(entries as Entry[]) });
  }
  return out;
}
