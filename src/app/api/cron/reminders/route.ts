import { NextResponse, type NextRequest } from "next/server";
import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { notifyHousehold } from "@/lib/push";
import { fmtInstant } from "@/lib/time";

export const dynamic = "force-dynamic";

// Runs daily at 18:00 UTC (vercel.json; Vercel Hobby allows one run a day). Sends each open deadline's reminder once,
// the evening before it is due: anything due in the next 30 hours.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const db = await getDb();
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 3600000);
  const due = await db.select().from(schema.deadline).where(and(eq(schema.deadline.done, false), isNull(schema.deadline.reminderSentAt), gt(schema.deadline.dueAtUtc, now), lte(schema.deadline.dueAtUtc, soon)));
  let sent = 0;
  for (const d of due) {
    sent += await notifyHousehold(d.householdId, { title: d.title, body: `Due ${fmtInstant(d.dueAtUtc, "Europe/London")} UK time`, url: "/trip/deadlines" });
    await db.update(schema.deadline).set({ reminderSentAt: now }).where(eq(schema.deadline.id, d.id));
  }
  return NextResponse.json({ deadlines: due.length, sent });
}
