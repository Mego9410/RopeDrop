// Dining-plan credit ledger. +granted at check-in, -used per meal. Balance = sum(delta).
export type Band = "adult" | "child" | "any";
export type CreditType = "qs" | "snack" | "mug";
export type Entry = { band: Band; creditType: CreditType; delta: number };
export type Traveller = { diningBand: "adult" | "child" | "under3" };
export type Plan = { nights: number; qsPerNight: number; snackPerNight: number };

/** Ledger rows to grant at check-in. Under-3s eat from an adult's plate and get no credits. */
export function grantEntries(plan: Plan, travellers: Traveller[]): Entry[] {
  const out: Entry[] = [];
  for (const band of ["adult", "child"] as const) {
    const n = travellers.filter((t) => t.diningBand === band).length;
    if (!n) continue;
    out.push({ band, creditType: "qs", delta: n * plan.nights * plan.qsPerNight });
    out.push({ band, creditType: "snack", delta: n * plan.nights * plan.snackPerNight });
  }
  const mugs = travellers.filter((t) => t.diningBand !== "under3").length;
  if (mugs) out.push({ band: "any", creditType: "mug", delta: mugs });
  return out;
}

export type Balances = Record<"adult" | "child", Record<"qs" | "snack", { granted: number; used: number; left: number }>> & { mug: number };

export function balances(entries: Entry[]): Balances {
  const z = () => ({ granted: 0, used: 0, left: 0 });
  const b: Balances = { adult: { qs: z(), snack: z() }, child: { qs: z(), snack: z() }, mug: 0 };
  for (const e of entries) {
    if (e.creditType === "mug") { b.mug += e.delta; continue; }
    if (e.band === "any") continue;
    const cell = b[e.band][e.creditType];
    if (e.delta > 0) cell.granted += e.delta; else cell.used -= e.delta;
    cell.left += e.delta;
  }
  return b;
}

/** Credits left per night remaining: the pace you can spend at without wasting any. */
export function pace(left: number, nightsRemaining: number): number {
  return nightsRemaining <= 0 ? left : Math.round((left / nightsRemaining) * 10) / 10;
}
