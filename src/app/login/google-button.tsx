"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

/** Starts Google sign-in through Neon Auth. With `switchAccount`, signs the current Google account out first. */
export function GoogleButton({ switchAccount = false }: { switchAccount?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      if (switchAccount) await authClient.signOut();
      const { error } = await authClient.signIn.social({ provider: "google", callbackURL: "/" });
      if (error) throw new Error(error.message);
    } catch {
      setError("Google sign-in didn't start. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={go} disabled={busy} className={switchAccount ? "btn btn-ghost w-full" : "btn btn-primary w-full"}>
        {busy ? "Opening Google…" : switchAccount ? "Use a different Google account" : "Continue with Google"}
      </button>
      {error && <p role="alert" className="t-label text-cherry">{error}</p>}
    </div>
  );
}
