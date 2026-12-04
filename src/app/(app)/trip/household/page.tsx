import { eq } from "drizzle-orm";
import { getContext } from "@/lib/context";
import { schema } from "@/db";
import { PageHeader, Section, Field } from "@/components/ui";
import { ErrorNote } from "@/components/entity-form";
import { inviteMember, removeMember, updateHousehold } from "@/actions/trip";
import { PushToggle } from "@/components/push-toggle";

export const metadata = { title: "Family" };

export default async function Household({ searchParams }: { searchParams: Promise<{ error?: string; invited?: string }> }) {
  const { db, hid, session } = await getContext();
  const sp = await searchParams;
  const [h] = await db.select().from(schema.household).where(eq(schema.household.id, hid));
  const users = await db.select().from(schema.appUser).where(eq(schema.appUser.householdId, hid));
  const me = users.find((u) => u.id === session.userId);
  return (
    <>
      <PageHeader title="Family" back="/trip" />
      <ErrorNote error={sp.error} />
      {sp.invited && <p role="status" className="card !bg-jungle text-sand-50 mb-4">Added. They can sign in with that email now.</p>}
      <Section title="Names">
        <form action={updateHousehold} className="card flex flex-col gap-3">
          <Field label="Family name"><input className="input" name="householdName" defaultValue={h.name} /></Field>
          <Field label="Your name"><input className="input" name="myName" defaultValue={me?.name ?? ""} /></Field>
          <button className="btn btn-sm self-end">Save</button>
        </form>
      </Section>
      <Section title="Who can see this trip">
        <ul className="card !p-0 divide mb-3">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0"><p className="font-bold">{u.name ?? u.email.split("@")[0]}{u.id === session.userId && " (you)"}</p><p className="t-caption text-ink-soft truncate">{u.email}</p></div>
              {u.id !== session.userId && <form action={removeMember}><input type="hidden" name="userId" value={u.id} /><button className="t-label text-danger">Remove</button></form>}
            </li>
          ))}
        </ul>
        <form action={inviteMember} className="card flex flex-col gap-3">
          <Field label="Invite by email"><input className="input" type="email" name="email" required /></Field>
          <Field label="Name"><input className="input" name="name" /></Field>
          <button className="btn btn-sm self-end">Add to family</button>
        </form>
      </Section>
      <Section title="Reminders on this phone">
        <PushToggle publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      </Section>
      <form action="/auth/signout" method="post"><button className="btn btn-ghost w-full">Sign out</button></form>
    </>
  );
}
