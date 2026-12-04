export const PARKS = [
  { id: "mk", name: "Magic Kingdom", short: "MK", color: "var(--park-mk)" },
  { id: "epcot", name: "EPCOT", short: "EPCOT", color: "var(--park-epcot)" },
  { id: "studios", name: "Hollywood Studios", short: "HS", color: "var(--coral)" },
  { id: "ak", name: "Animal Kingdom", short: "AK", color: "var(--jungle)" },
  { id: "springs", name: "Disney Springs", short: "Springs", color: "var(--lagoon)" },
  { id: "rest", name: "Rest or travel day", short: "Rest", color: "var(--gold-700)" },
] as const;
export type ParkId = (typeof PARKS)[number]["id"];
export const parkById = (id: string | null | undefined) => PARKS.find((p) => p.id === id);

export const cmToIn = (cm: number) => Math.round(cm / 2.54);

/** Who in the party can ride, given a minimum height. Unmeasured travellers count as unknown. */
export function eligibility(minHeightCm: number | null, travellers: { name: string; heightCm: number | null }[]) {
  if (!minHeightCm) return { all: true, can: travellers.map((t) => t.name), cannot: [] as string[], unknown: [] as string[] };
  const can: string[] = [], cannot: string[] = [], unknown: string[] = [];
  for (const t of travellers) {
    if (t.heightCm == null) unknown.push(t.name);
    else if (t.heightCm >= minHeightCm) can.push(t.name);
    else cannot.push(t.name);
  }
  return { all: cannot.length === 0 && unknown.length === 0, can, cannot, unknown };
}
