import "server-only";
import * as webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:hello@example.com", pub, priv);
  configured = true;
  return true;
}

/** Send a notification to every subscribed device in a household. Removes dead subscriptions. */
export async function notifyHousehold(householdId: string, payload: { title: string; body: string; url?: string }) {
  if (!configure()) return 0;
  const db = await getDb();
  const users = await db.select({ id: schema.appUser.id }).from(schema.appUser).where(eq(schema.appUser.householdId, householdId));
  if (!users.length) return 0;
  const subs = await db.select().from(schema.pushSubscription).where(inArray(schema.pushSubscription.userId, users.map((u) => u.id)));
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(s.subscription as webpush.PushSubscription, JSON.stringify(payload), { TTL: 3600 });
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.delete(schema.pushSubscription).where(eq(schema.pushSubscription.id, s.id));
    }
  }
  return sent;
}
