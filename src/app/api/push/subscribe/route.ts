import { NextResponse, type NextRequest } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const sub = await req.json();
  if (typeof sub?.endpoint !== "string" || !sub.endpoint.startsWith("https://")) return NextResponse.json({ error: "bad subscription" }, { status: 400 });
  const db = await getDb();
  await db.delete(schema.pushSubscription).where(and(eq(schema.pushSubscription.userId, s.userId), sql`${schema.pushSubscription.subscription}->>'endpoint' = ${sub.endpoint}`));
  await db.insert(schema.pushSubscription).values({ userId: s.userId, subscription: sub });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const { endpoint } = await req.json();
  const db = await getDb();
  await db.delete(schema.pushSubscription).where(and(eq(schema.pushSubscription.userId, s.userId), sql`${schema.pushSubscription.subscription}->>'endpoint' = ${String(endpoint)}`));
  return NextResponse.json({ ok: true });
}
