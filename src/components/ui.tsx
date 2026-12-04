import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { parkById } from "@/lib/rides";

export function PageHeader({ title, back, action, kicker }: { title: string; back?: string; action?: React.ReactNode; kicker?: string }) {
  return (
    <header className="flex items-end justify-between gap-3 mb-6 pt-2">
      <div className="min-w-0">
        {back && (
          <Link href={back} className="inline-flex items-center gap-1 text-lagoon t-label mb-2 -ml-1"><ChevronLeft size={18} aria-hidden />Back</Link>
        )}
        {kicker && <p className="t-label text-ink-soft uppercase tracking-wider">{kicker}</p>}
        <h1 className="t-display-lg text-twilight truncate">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="t-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ParkTag({ parkId, size = "md" }: { parkId: string | null | undefined; size?: "md" | "sm" }) {
  const p = parkById(parkId);
  if (!p) return <span className="tag bg-sand-200 !text-ink-soft">No park</span>;
  return <span className={`tag ${size === "sm" ? "!px-2" : ""}`} style={{ background: p.color }}>{size === "sm" ? p.short : p.name}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="card text-ink-soft text-center">{children}</p>;
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="card flex-1 min-w-0">
      <p className="t-label text-ink-soft">{label}</p>
      <p className="t-display-md text-twilight">{value}</p>
      {sub && <p className="t-caption text-ink-soft">{sub}</p>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
