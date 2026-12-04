import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, signLinkToken, sendLoginEmail, appUrl } from "@/lib/auth";
import { z } from "zod";

export const metadata: Metadata = { title: "Sign in" };

async function requestLink(formData: FormData) {
  "use server";
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) redirect("/login?error=email");
  const token = await signLinkToken(email.data);
  const url = `${appUrl()}/auth/verify?token=${encodeURIComponent(token)}`;
  let how: "sent" | "shown";
  try { how = await sendLoginEmail(email.data, url); } catch { redirect("/login?error=send"); }
  if (how === "shown") redirect(`/login?dev=${encodeURIComponent(url)}`);
  redirect(`/login?sent=${encodeURIComponent(email.data)}`);
}

const ERRORS: Record<string, string> = {
  email: "That doesn't look like an email address.",
  send: "We couldn't send the email. Try again in a minute.",
  link: "That link has expired or was already used. Ask for a new one.",
  closed: "This Rope Drop is private. Ask the family member who set it up to invite you.",
};

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (await getSession()) redirect("/");
  const sp = await searchParams;
  return (
    <main className="min-h-dvh bg-twilight text-sand-50 flex flex-col items-center justify-center px-6 py-12">
      <img src="/rope-drop-mark.svg" alt="" width={96} height={96} className="rounded-[22px] mb-6" />
      <h1 className="t-display-lg mb-2">Rope Drop</h1>
      <p className="text-sand-200 mb-8 text-center max-w-xs">Our Walt Disney World trip: every day, booking and snack credit in one place.</p>
      <div className="w-full max-w-sm bg-sand-50 text-ink rounded-[22px] p-6">
        {sp.sent ? (
          <div role="status">
            <h2 className="t-title mb-2">Check your email</h2>
            <p className="text-ink-soft">We sent a sign-in link to <strong className="text-ink">{sp.sent}</strong>. It works for 20 minutes.</p>
            <a href="/login" className="link inline-block mt-4">Use a different email</a>
          </div>
        ) : sp.dev ? (
          <div role="status">
            <h2 className="t-title mb-2">Development sign-in</h2>
            <p className="text-ink-soft mb-4">Email isn&apos;t set up (no RESEND_API_KEY), so here is your link.</p>
            <a className="btn w-full" href={sp.dev}>Sign in</a>
          </div>
        ) : (
          <form action={requestLink} className="flex flex-col gap-4">
            <label className="field"><span>Email</span>
              <input className="input" type="email" name="email" autoComplete="email" required placeholder="you@example.com" />
            </label>
            {sp.error && <p role="alert" className="text-danger t-label">{ERRORS[sp.error] ?? "Something went wrong."}</p>}
            <button className="btn">Email me a sign-in link</button>
          </form>
        )}
      </div>
    </main>
  );
}
