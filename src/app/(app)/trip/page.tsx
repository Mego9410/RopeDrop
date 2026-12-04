import Link from "next/link";
import { ChevronRight, Plane, BedDouble, Users, Car, CalendarClock, Wallet, FileText, Backpack, Camera, Home, Settings, Plus, Utensils } from "lucide-react";
import { requireTrip } from "@/lib/context";
import { PageHeader } from "@/components/ui";
import { BrandIcon } from "@/components/brand-icon";
import { fmtDate } from "@/lib/time";

export const metadata = { title: "Trip" };

const GROUPS: { title: string; items: { href: string; label: string; sub: string; icon: React.ReactNode }[] }[] = [
  { title: "Bookings", items: [
    { href: "/trip/travellers", label: "Travellers", sub: "Heights, dining bands", icon: <Users aria-hidden /> },
    { href: "/trip/flights", label: "Flights", sub: "Times, seats, status", icon: <Plane aria-hidden /> },
    { href: "/trip/stays", label: "Stays", sub: "Hotel, villa, perks", icon: <BedDouble aria-hidden /> },
    { href: "/trip/tickets", label: "Tickets", sub: "Park tickets per person", icon: <BrandIcon name="ticket" size={24} /> },
    { href: "/trip/transport", label: "Transport", sub: "Car hire, transfers, parking", icon: <Car aria-hidden /> },
    { href: "/trip/reservations", label: "Reservations", sub: "Dining, Lightning Lane, parties", icon: <Utensils aria-hidden /> },
  ] },
  { title: "Planning", items: [
    { href: "/trip/deadlines", label: "Deadlines", sub: "Booking windows and reminders", icon: <CalendarClock aria-hidden /> },
    { href: "/trip/budget", label: "Budget", sub: "Costs and who paid", icon: <Wallet aria-hidden /> },
    { href: "/trip/documents", label: "Documents", sub: "ESTAs, insurance, confirmations", icon: <FileText aria-hidden /> },
    { href: "/trip/packing", label: "Packing", sub: "Lists for everyone", icon: <Backpack aria-hidden /> },
    { href: "/trip/memories", label: "Memories", sub: "Photos from each day", icon: <Camera aria-hidden /> },
  ] },
  { title: "Settings", items: [
    { href: "/trip/settings", label: "Trip settings", sub: "Dates, name, currency", icon: <Settings aria-hidden /> },
    { href: "/trip/household", label: "Family & notifications", sub: "Invite, reminders, sign out", icon: <Home aria-hidden /> },
    { href: "/trip/new", label: "Plan another trip", sub: "", icon: <Plus aria-hidden /> },
  ] },
];

export default async function TripHub() {
  const { trip } = await requireTrip();
  return (
    <>
      <PageHeader title={trip.title} kicker={`${fmtDate(trip.startDate)} – ${fmtDate(trip.endDate)}`} />
      {GROUPS.map((g) => (
        <section key={g.title} className="mb-6">
          <h2 className="t-label text-ink-soft uppercase tracking-wider mb-2">{g.title}</h2>
          <ul className="card !p-0 divide">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} className="flex items-center gap-3 px-4 py-3 min-h-14">
                  <span className="text-lagoon">{i.icon}</span>
                  <span className="flex-1 min-w-0"><span className="block font-bold">{i.label}</span>{i.sub && <span className="block t-caption text-ink-soft">{i.sub}</span>}</span>
                  <ChevronRight className="text-ink-soft" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
