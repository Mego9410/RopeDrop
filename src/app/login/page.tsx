import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSignInState } from "@/lib/auth";
import { GoogleButton } from "./google-button";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const REFUSALS = {
  closed: "This Rope Drop is private and this Google account isn't on the list. Ask the family member who set it up to add you.",
  unverified: "Google hasn't confirmed this email address yet, so we can't let it in.",
} as const;

export default async function Login() {
  const { session, refusal, email } = await getSignInState();
  if (session) redirect("/");
  return (
    <main className="min-h-dvh bg-paper text-ink flex flex-col">
      <header className="relative h-[420px] overflow-hidden flex-none">
        <img src="/illustrations/setup.jpg" alt="" className="absolute left-0 top-24 w-full h-auto" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-paper" />
        <div className="relative px-6 pt-6">
          <p className="flex items-center gap-2 font-display text-[18px] leading-[22px]">
            <img src="/rope-drop-mark.svg" alt="" width={26} height={26} />Rope Drop
          </p>
        </div>
      </header>
      <div className="relative -mt-10 px-6 pb-12 flex flex-col gap-4 max-w-md w-full mx-auto">
        <h1 className="t-display-lg">Sign in</h1>
        <p className="text-ink-soft">Our Walt Disney World trip: every day, booking and snack credit in one place.</p>
        {refusal ? (
          <div role="alert" className="card flex flex-col gap-3">
            <p><strong>Not authorised.</strong> {REFUSALS[refusal]}</p>
            {email && <p className="t-caption text-ink-soft">Signed in to Google as {email}</p>}
            <GoogleButton switchAccount />
          </div>
        ) : (
          <GoogleButton />
        )}
      </div>
    </main>
  );
}
