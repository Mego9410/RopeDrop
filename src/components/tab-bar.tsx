"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, CalendarDays, Utensils, Luggage } from "lucide-react";
import { BrandIcon } from "./brand-icon";

const TABS = [
  { href: "/", label: "Today", icon: <Sun size={22} aria-hidden /> },
  { href: "/days", label: "Days", icon: <CalendarDays size={22} aria-hidden /> },
  { href: "/rides", label: "Rides", icon: <BrandIcon name="height" size={22} /> },
  { href: "/dining", label: "Dining", icon: <Utensils size={22} aria-hidden /> },
  { href: "/trip", label: "Trip", icon: <Luggage size={22} aria-hidden /> },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pointer-events-none">
      <ul className="mx-auto max-w-md flex justify-between bg-twilight rounded-[999px] px-2 py-1.5 shadow-lg pointer-events-auto">
        {TABS.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1">
              <Link href={t.href} aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-[999px] py-1.5 t-caption ${active ? "bg-twilight-600 text-gold" : "text-sand-200"}`}>
                {t.icon}{t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
