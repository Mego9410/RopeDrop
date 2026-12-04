"use client";
import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";

function b64ToBytes(s: string) {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"loading" | "on" | "off" | "unsupported" | "denied" | "ios">("loading");
  useEffect(() => {
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      const ios = /iphone|ipad/i.test(navigator.userAgent) && !(navigator as any).standalone;
      setState(ios ? "ios" : "unsupported"); return;
    }
    if (Notification.permission === "denied") { setState("denied"); return; }
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setState(s ? "on" : "off"));
  }, [publicKey]);

  async function enable() {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { setState("denied"); return; }
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
    await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
    setState("on");
  }
  async function disable() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      await sub.unsubscribe();
    }
    setState("off");
  }

  const msg = {
    loading: "Checking…",
    unsupported: "This browser can't show reminders.",
    ios: "On iPhone, add Rope Drop to your Home Screen (Share → Add to Home Screen), open it from there, then turn reminders on.",
    denied: "Notifications are blocked. Allow them in your phone's settings for this site.",
    on: "Reminders are on for this phone: a reminder the evening before each deadline.",
    off: "Get a nudge before booking windows open.",
  }[state];
  return (
    <div className="card flex flex-col gap-3">
      <p className="text-ink-soft">{msg}</p>
      {state === "off" && <button className="btn btn-sm self-start" onClick={enable}><Bell size={16} aria-hidden />Turn on reminders</button>}
      {state === "on" && <button className="btn btn-sm btn-ghost self-start" onClick={disable}><BellOff size={16} aria-hidden />Turn off</button>}
    </div>
  );
}
