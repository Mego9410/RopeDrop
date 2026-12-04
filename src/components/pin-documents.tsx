"use client";
import { useEffect, useState } from "react";

/** Asks the service worker to keep pinned documents in its cache so they open offline. */
export function PinDocuments({ urls }: { urls: string[] }) {
  const [state, setState] = useState<"idle" | "done" | "unsupported">("idle");
  useEffect(() => {
    if (!urls.length) return;
    if (!("caches" in window)) { setState("unsupported"); return; }
    caches.open("rd-docs").then(async (c) => {
      for (const u of urls) { if (!(await c.match(u))) await c.add(new Request(u, { mode: "no-cors" })).catch(() => {}); }
      setState("done");
    });
  }, [urls]);
  if (!urls.length || state === "idle") return null;
  return <p className="t-caption text-jungle mb-3">{state === "done" ? `${urls.length} document${urls.length > 1 ? "s" : ""} saved for offline use on this phone.` : "This browser can't keep documents offline."}</p>;
}
