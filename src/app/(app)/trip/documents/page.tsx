import { and, asc, eq } from "drizzle-orm";
import { FileText, Pin } from "lucide-react";
import { requireTrip, travellersFor } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Empty, Field } from "@/components/ui";
import { ErrorNote } from "@/components/entity-form";
import { addDocument, deleteDocument } from "@/actions/trip";
import { fmtDate, todayIn, daysBetween, PARK_TZ } from "@/lib/time";
import { PinDocuments } from "@/components/pin-documents";

export const metadata = { title: "Documents" };
const KINDS = [["esta", "ESTA"], ["insurance", "Insurance"], ["confirmation", "Confirmation"], ["ticket", "Ticket"], ["other", "Other"]] as const;

export default async function Documents({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { db, hid, trip } = await requireTrip();
  const { error } = await searchParams;
  const travellers = await travellersFor(trip.id, hid);
  const rows = await db.select().from(schema.document).where(and(eq(schema.document.tripId, trip.id), eq(schema.document.householdId, hid))).orderBy(asc(schema.document.kind), asc(schema.document.title));
  const today = todayIn(PARK_TZ);
  return (
    <>
      <PageHeader title="Documents" back="/trip" />
      <ErrorNote error={error} />
      <details className="mb-4">
        <summary className="btn btn-ghost w-full">Add a document</summary>
        <form action={addDocument} className="card mt-3 grid grid-cols-2 gap-3">
          <div className="col-span-2"><Field label="Title"><input className="input" name="title" required placeholder="ESTA – Sam" /></Field></div>
          <Field label="Type"><select className="input" name="kind">{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Whose"><select className="input" name="travellerId"><option value="">Everyone</option>{travellers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
          <Field label="Expires"><input className="input" type="date" name="expiresOn" /></Field>
          <label className="flex items-center gap-3 min-h-11 self-end"><input type="checkbox" name="offlinePinned" defaultChecked className="size-5" /><span className="t-label">Keep offline</span></label>
          <div className="col-span-2"><Field label="File (photo or PDF, up to 10 MB)"><input className="text-sm" type="file" name="file" accept="image/*,application/pdf" /></Field></div>
          <div className="col-span-2 flex justify-end"><button className="btn btn-sm">Save document</button></div>
        </form>
      </details>
      <PinDocuments urls={rows.filter((r) => r.offlinePinned && r.blobUrl && !r.blobUrl.startsWith("data:")).map((r) => r.blobUrl!)} />
      {rows.length === 0 ? <Empty>Keep ESTAs, insurance and confirmations here so they open without signal.</Empty> : (
        <ul className="card !p-0 divide">
          {rows.map((d) => {
            const expiring = d.expiresOn && daysBetween(today, d.expiresOn) < 30;
            return (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <FileText className="text-lagoon shrink-0" aria-hidden />
                <div className="flex-1 min-w-0">
                  {d.blobUrl ? <a href={d.blobUrl} target="_blank" rel="noreferrer" className="font-bold underline decoration-sand-200">{d.title}</a> : <p className="font-bold">{d.title}</p>}
                  <p className="t-caption text-ink-soft flex items-center gap-1">
                    {KINDS.find(([v]) => v === d.kind)?.[1] ?? d.kind}
                    {d.travellerId && ` · ${travellers.find((t) => t.id === d.travellerId)?.name ?? ""}`}
                    {d.expiresOn && <span className={expiring ? "text-danger" : ""}> · expires {fmtDate(d.expiresOn)}</span>}
                    {d.offlinePinned && <Pin size={12} aria-label="Kept offline" />}
                  </p>
                </div>
                <form action={deleteDocument}><input type="hidden" name="id" value={d.id} /><button className="t-label text-danger">Delete</button></form>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
