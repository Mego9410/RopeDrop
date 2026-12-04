import { and, asc, eq } from "drizzle-orm";
import { Check, Sparkles } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty } from "@/components/ui";
import { EntityForm, ErrorNote } from "@/components/entity-form";
import { fmtInstant, PARK_TZ } from "@/lib/time";
import { generateDeadlines, toggleDeadline } from "@/actions/trip";

export const metadata = { title: "Deadlines" };

function rel(d: Date) {
  const days = Math.round((d.getTime() - Date.now()) / 86400000);
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} ago`;
  if (days === 0) return "today";
  return `in ${days} day${days === 1 ? "" : "s"}`;
}

export default async function Deadlines({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const rows = await db.select().from(schema.deadline).where(and(eq(schema.deadline.tripId, trip.id), eq(schema.deadline.householdId, hid))).orderBy(asc(schema.deadline.dueAtUtc));
  const open = rows.filter((r) => !r.done), closed = rows.filter((r) => r.done);
  return (
    <>
      <PageHeader title="Deadlines" back="/trip" />
      <ErrorNote error={error} />
      <form action={generateDeadlines} className="mb-3">
        <button className="btn btn-gold w-full"><Sparkles size={18} aria-hidden />Work out booking windows</button>
      </form>
      <p className="t-caption text-ink-soft mb-4">Calculates dining, Lightning Lane, ESTA and check-in dates from your stays, flights and park days, and updates them if those change. Reminders go out the evening before.</p>
      <EntityForm entity="deadline" />
      {rows.length === 0 ? <Empty>No deadlines yet.</Empty> : (
        <ul className="card !p-0 divide">
          {[...open, ...closed].map((d) => {
            const due = new Date(d.dueAtUtc);
            const overdue = !d.done && due < new Date();
            return (
              <li key={d.id} className={`flex items-start gap-3 px-4 py-3 ${d.done ? "opacity-60" : ""}`}>
                <form action={toggleDeadline}>
                  <input type="hidden" name="id" value={d.id} /><input type="hidden" name="done" value={d.done ? "0" : "1"} />
                  <button aria-label={d.done ? `Mark "${d.title}" not done` : `Mark "${d.title}" done`}
                    className={`size-7 rounded-full border-2 flex items-center justify-center ${d.done ? "bg-jungle border-jungle text-sand-50" : "border-sand-200"}`}>
                    {d.done && <Check size={16} aria-hidden />}
                  </button>
                </form>
                <div className="flex-1 min-w-0">
                  <p className={`font-bold ${d.done ? "line-through" : ""}`}>{d.title}</p>
                  <p className={`t-caption ${overdue ? "text-danger" : "text-ink-soft"}`}>
                    {fmtInstant(due, "Europe/London")} UK · {fmtInstant(due, PARK_TZ, { hour: "2-digit", minute: "2-digit" })} Orlando · {rel(due)}
                  </p>
                  {!d.rule && <EntityForm entity="deadline" row={d} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
