import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireSession } from "./auth";

/** Signed-in user, database and current trip. Every query below must filter by householdId. */
export const getContext = cache(async () => {
  const session = await requireSession();
  const db = await getDb();
  const trips = await db.select().from(schema.trip).where(eq(schema.trip.householdId, session.householdId)).orderBy(desc(schema.trip.startDate));
  const chosen = (await cookies()).get("rd_trip")?.value;
  const trip = trips.find((t) => t.id === chosen) ?? trips[0] ?? null;
  return { session, db, trip, trips, hid: session.householdId };
});

export async function requireTrip() {
  const ctx = await getContext();
  if (!ctx.trip) {
    const { redirect } = await import("next/navigation");
    redirect("/trip/new");
  }
  return ctx as typeof ctx & { trip: NonNullable<typeof ctx.trip> };
}

export async function travellersFor(tripId: string, hid: string) {
  const db = await getDb();
  return db.select().from(schema.traveller).where(and(eq(schema.traveller.tripId, tripId), eq(schema.traveller.householdId, hid))).orderBy(schema.traveller.name);
}
