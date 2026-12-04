import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { verifyLinkToken, startSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const base = new URL("/", req.url);
  const email = await verifyLinkToken(req.nextUrl.searchParams.get("token") ?? "");
  if (!email) return NextResponse.redirect(new URL("/login?error=link", base));
  const db = await getDb();
  let [user] = await db.select().from(schema.appUser).where(eq(schema.appUser.email, email));
  if (!user) {
    const allowed = (process.env.ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (allowed.length && !allowed.includes(email)) return NextResponse.redirect(new URL("/login?error=closed", base));
    const [h] = await db.insert(schema.household).values({ name: `${email.split("@")[0]}'s family` }).returning();
    [user] = await db.insert(schema.appUser).values({ householdId: h.id, email }).returning();
  }
  await startSession({ userId: user.id, householdId: user.householdId, email });
  return NextResponse.redirect(new URL("/", base));
}
