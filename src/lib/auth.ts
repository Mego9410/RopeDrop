import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

const COOKIE = "rd_session";
const SESSION_DAYS = 90;

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET must be set to a long random string");
  return new TextEncoder().encode(s);
}

export type Session = { userId: string; householdId: string; email: string };

export async function signLinkToken(email: string) {
  return new SignJWT({ email, purpose: "login" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("20m").sign(key());
}

export async function verifyLinkToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key());
    return payload.purpose === "login" && typeof payload.email === "string" ? payload.email : null;
  } catch { return null; }
}

export async function startSession(s: Session) {
  const jwt = await new SignJWT({ ...s }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${SESSION_DAYS}d`).sign(key());
  (await cookies()).set(COOKIE, jwt, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export const getSession = cache(async (): Promise<Session | null> => {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return null;
  try {
    const { payload } = await jwtVerify(c, key());
    if (typeof payload.userId !== "string" || typeof payload.householdId !== "string") return null;
    return { userId: payload.userId, householdId: payload.householdId, email: String(payload.email) };
  } catch { return null; }
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function sendLoginEmail(email: string, url: string): Promise<"sent" | "shown"> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (RESEND_API_KEY)");
    return "shown";
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "Rope Drop <onboarding@resend.dev>",
      to: email,
      subject: "Your Rope Drop sign-in link",
      text: `Tap to sign in to Rope Drop:\n\n${url}\n\nThe link works for 20 minutes. If you didn't ask for it, ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;background:#FBF6EC;padding:24px;color:#1B2340"><h1 style="font-family:Georgia,serif;color:#232B5C">Rope Drop</h1><p>Tap to sign in. The link works for 20 minutes.</p><p><a href="${url}" style="display:inline-block;background:#232B5C;color:#FBF6EC;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700">Sign in</a></p><p style="color:#4A5273;font-size:13px">If you didn't ask for this, ignore this email.</p></div>`,
    }),
  });
  if (!res.ok) throw new Error(`Email failed: ${res.status}`);
  return "sent";
}

export function appUrl() {
  return process.env.APP_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
}
