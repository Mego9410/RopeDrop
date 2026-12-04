import { and, asc, eq } from "drizzle-orm";
import { RefreshCw } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty, Stat } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { markPaid, refreshFx } from "@/actions/trip";

export const metadata = { title: "Budget" };

export default async function Budget({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const rows = await db.select().from(schema.budgetItem).where(and(eq(schema.budgetItem.tripId, trip.id), eq(schema.budgetItem.householdId, hid))).orderBy(asc(schema.budgetItem.category), asc(schema.budgetItem.title));
  const users = await db.select().from(schema.appUser).where(eq(schema.appUser.householdId, hid));
  const who = (id: string | null) => users.find((u) => u.id === id)?.name ?? users.find((u) => u.id === id)?.email.split("@")[0];
  const home = trip.currencyHome;
  const money = (v: number, c = home) => new Intl.NumberFormat("en-GB", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(v);
  const inHome = (r: (typeof rows)[number]) => r.currency === home ? Number(r.amount) : r.fxRate ? Number(r.amount) * Number(r.fxRate) : null;
  const total = rows.reduce((s, r) => s + (inHome(r) ?? 0), 0);
  const paid = rows.filter((r) => r.paid).reduce((s, r) => s + (inHome(r) ?? 0), 0);
  const missingFx = rows.some((r) => inHome(r) === null);
  const cats = [...new Set(rows.map((r) => r.category))];
  return (
    <>
      <PageHeader title="Budget" back="/trip" />
      <ErrorNote error={error} />
      <div className="flex gap-3 mb-4">
        <Stat label="Total" value={money(total)} sub={missingFx ? "Some costs not converted yet" : undefined} />
        <Stat label="Still to pay" value={money(total - paid)} />
      </div>
      <form action={refreshFx} className="mb-4"><button className="btn btn-ghost btn-sm w-full"><RefreshCw size={16} aria-hidden />Update exchange rates for unpaid costs</button></form>
      <EntityForm entity="budget" />
      {rows.length === 0 ? <Empty>Add the big costs first: flights, stay, tickets.</Empty> : cats.map((c) => (
        <section key={c} className="mb-4">
          <h2 className="t-label text-ink-soft uppercase tracking-wider mb-2">{c} · {money(rows.filter((r) => r.category === c).reduce((s, r) => s + (inHome(r) ?? 0), 0))}</h2>
          <ul className="card !p-0 divide">
            {rows.filter((r) => r.category === c).map((r) => (
              <li key={r.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold">{r.title}</p>
                    <p className="t-caption text-ink-soft">
                      {money(Number(r.amount), r.currency)}{r.currency !== home && inHome(r) !== null ? ` ≈ ${money(inHome(r)!)}` : ""}
                      {r.paid ? ` · paid${who(r.paidBy) ? ` by ${who(r.paidBy)}` : ""}` : ""}
                    </p>
                  </div>
                  <form action={markPaid}>
                    <input type="hidden" name="id" value={r.id} /><input type="hidden" name="paid" value={r.paid ? "0" : "1"} />
                    <button className={`chip ${r.paid ? "bg-jungle text-sand-50" : "bg-sand-200 text-ink"}`}>{r.paid ? "Paid" : "Mark paid"}</button>
                  </form>
                </div>
                <EntityForm entity="budget" row={r} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
