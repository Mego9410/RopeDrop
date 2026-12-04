import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { count, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { neonAuth } from "@/lib/neon-auth";

export type Session = { userId: string; householdId: string; email: string };

/** Why a signed-in Neon Auth user has no Rope Drop session. */
export type Refusal = "unverified" | "closed";

const allowedEmails = () => (process.env.ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

/**
 * Maps the Neon Auth user to a Rope Drop user and household.
 * - An app_user with this email (created by a family invite or an earlier sign-in) is used as is.
 * - Otherwise, an email in ALLOWED_EMAILS joins the household of another allowed email, or starts one.
 * - With ALLOWED_EMAILS empty, only the very first user may start a household. Everyone else needs an invite.
 */
const resolve = cache(async (): Promise<{ session: Session | null; refusal?: Refusal; email?: string }> => {
  let data;
  try { ({ data } = await neonAuth().getSession()); } catch { return { session: null }; }
  const user = data?.user;
  if (!user?.email) return { session: null };
  const email = user.email.trim().toLowerCase();
  if (!user.emailVerified) return { session: null, refusal: "unverified", email };

  const db = await getDb();
  let [me] = await db.select().from(schema.appUser).where(eq(schema.appUser.email, email));
  if (!me) {
    const allowed = allowedEmails();
    let householdId: string | undefined;
    if (allowed.length) {
      if (!allowed.includes(email)) return { session: null, refusal: "closed", email };
      const others = await db.select().from(schema.appUser);
      householdId = others.find((u) => allowed.includes(u.email.toLowerCase()))?.householdId;
    } else {
      const [{ n }] = await db.select({ n: count() }).from(schema.household);
      if (n > 0) return { session: null, refusal: "closed", email };
    }
    if (!householdId) {
      const [h] = await db.insert(schema.household).values({ name: `${(user.name || email.split("@")[0]).split(" ")[0]}'s family` }).returning();
      householdId = h.id;
    }
    [me] = await db.insert(schema.appUser).values({ householdId, email, name: user.name || null }).returning();
  } else if (!me.name && user.name) {
    await db.update(schema.appUser).set({ name: user.name }).where(eq(schema.appUser.id, me.id));
  }
  return { session: { userId: me.id, householdId: me.householdId, email } };
});

export const getSession = async () => (await resolve()).session;
export const getSignInState = resolve;

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}
