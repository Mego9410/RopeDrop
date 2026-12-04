import { createTrip } from "@/actions/trip";
import { PageHeader } from "@/components/ui";
import { TripFields } from "@/components/trip-form";
import { ErrorNote } from "@/components/entity-form";
import { getContext } from "@/lib/context";

export const metadata = { title: "New trip" };

export default async function NewTrip({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { trip } = await getContext();
  const { error } = await searchParams;
  return (
    <>
      <PageHeader title={trip ? "New trip" : "Let's plan a trip"} back={trip ? "/trip" : undefined} />
      {!trip && <p className="text-ink-soft mb-4">Start with the dates. You can add flights, the hotel, tickets and the family next.</p>}
      <ErrorNote error={error} />
      <form action={createTrip} className="flex flex-col gap-4">
        <TripFields />
        <button className="btn">Create trip</button>
      </form>
    </>
  );
}
