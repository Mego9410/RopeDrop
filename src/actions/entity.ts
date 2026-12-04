"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { schema } from "@/db";
import { getContext } from "@/lib/context";
import { ENTITIES, type EntityDef, type EntityName, type FieldDef } from "@/lib/entities";
import { zonedToUtc } from "@/lib/time";

function parseField(f: FieldDef, fd: FormData): unknown {
  const raw = fd.get(f.name);
  const s = typeof raw === "string" ? raw.trim() : "";
  switch (f.type) {
    case "checkbox": return fd.get(f.name) === "on";
    case "number": return s === "" ? null : Math.round(Number(s));
    case "money": return s === "" ? null : Number(s).toFixed(2);
    case "zoned": {
      if (!s) return null;
      const tz = f.tz ?? String(fd.get(f.tzField!) ?? "America/New_York");
      const [date, time] = s.split("T");
      return zonedToUtc(date, time ?? "00:00", tz);
    }
    default: return s === "" ? null : s;
  }
}

export async function saveEntity(formData: FormData) {
  const name = String(formData.get("_entity")) as EntityName;
  const def: EntityDef = ENTITIES[name];
  if (!def) throw new Error("Unknown record type");
  const { db, hid, trip } = await getContext();
  if (!trip) redirect("/trip/new");

  const values: Record<string, unknown> = {};
  for (const f of def.fields) {
    const v = parseField(f, formData);
    if (f.required && (v === null || v === "")) redirect(`${def.back}?error=${encodeURIComponent(`${f.label} is required`)}`);
    if (v !== null && !Number.isNaN(v)) values[f.name] = v;
    else if (v === null) values[f.name] = null;
  }

  // Referenced travellers and attractions must belong to this household / reference data.
  if (values.travellerId) {
    const [t] = await db.select({ id: schema.traveller.id }).from(schema.traveller)
      .where(and(eq(schema.traveller.id, String(values.travellerId)), eq(schema.traveller.householdId, hid)));
    if (!t) throw new Error("Traveller not found");
  }
  if (values.attractionId) {
    const [a] = await db.select({ id: schema.attraction.id }).from(schema.attraction).where(eq(schema.attraction.id, String(values.attractionId)));
    if (!a) values.attractionId = null;
  }

  const table = def.table;
  const id = String(formData.get("_id") ?? "");
  const hasUpdatedAt = "updatedAt" in table;
  if (id) {
    await db.update(table).set({ ...values, ...(hasUpdatedAt ? { updatedAt: new Date() } : {}) })
      .where(and(eq(table.id, id), eq(table.householdId, hid)));
  } else {
    await db.insert(table).values({ ...values, householdId: hid, ...(def.scope === "trip" ? { tripId: trip.id } : {}) });
  }
  revalidatePath("/", "layout");
  redirect(String(formData.get("_back") || def.back));
}

export async function deleteEntity(formData: FormData) {
  const name = String(formData.get("_entity")) as EntityName;
  const def: EntityDef = ENTITIES[name];
  if (!def) throw new Error("Unknown record type");
  const { db, hid } = await getContext();
  await db.delete(def.table).where(and(eq(def.table.id, String(formData.get("_id"))), eq(def.table.householdId, hid)));
  revalidatePath("/", "layout");
  redirect(String(formData.get("_back") || def.back));
}
