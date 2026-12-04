import { updateTrip, deleteTrip } from "@/actions/trip";
import { PageHeader, Section } from "@/components/ui";
import { TripFields } from "@/components/trip-form";
import { ErrorNote } from "@/components/entity-form";
import { requireTrip } from "@/lib/context";

export const metadata = { title: "Trip settings" };

export default async function TripSettings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { trip } = await requireTrip();
  const { error } = await searchParams;
  return (
    <>
      <PageHeader title="Trip settings" back="/trip" />
      <ErrorNote error={error} />
      <form action={updateTrip} className="flex flex-col gap-4 mb-8">
        <TripFields t={trip} />
        <button className="btn">Save</button>
      </form>
      <Section title="Delete this trip">
        <form action={deleteTrip} className="card flex flex-col gap-3">
          <p className="text-ink-soft">This deletes every day, booking, meal and document in <strong className="text-ink">{trip.title}</strong>. Type the trip name to confirm.</p>
          <input className="input" name="confirm" aria-label="Trip name" autoComplete="off" />
          <button className="btn btn-danger">Delete trip</button>
        </form>
      </Section>
    </>
  );
}
