import { ENTITIES, type EntityDef, type EntityName, type FieldDef } from "@/lib/entities";
import { saveEntity, deleteEntity } from "@/actions/entity";
import { utcToZoned } from "@/lib/time";
import { Plus, Pencil } from "lucide-react";

type Opt = { value: string; label: string };

function inputValue(f: FieldDef, row: Record<string, any> | undefined): string {
  const v = row?.[f.name] ?? f.default;
  if (v == null) return "";
  if (f.type === "zoned") {
    if (!row?.[f.name]) return "";
    const tz = f.tz ?? row?.[f.tzField!] ?? "America/New_York";
    const z = utcToZoned(new Date(v), tz);
    return `${z.date}T${z.time}`;
  }
  return String(v);
}

function Input({ f, row, travellers, attractions }: { f: FieldDef; row?: Record<string, any>; travellers: Opt[]; attractions: Opt[] }) {
  const common = { name: f.name, id: `${f.name}-${row?.id ?? "new"}`, required: f.required, placeholder: f.placeholder };
  const val = inputValue(f, row);
  if (f.type === "checkbox") {
    return (
      <label className={`flex items-center gap-3 min-h-11 ${f.half ? "" : "col-span-2"}`}>
        <input type="checkbox" name={f.name} defaultChecked={row ? !!row[f.name] : !!f.default} className="size-5 accent-[var(--twilight)]" />
        <span className="t-label">{f.label}</span>
      </label>
    );
  }
  let el: React.ReactNode;
  if (f.type === "textarea") el = <textarea {...common} defaultValue={val} rows={3} className="input" />;
  else if (f.type === "select" || f.type === "traveller" || f.type === "attraction") {
    const opts = f.type === "traveller" ? travellers : f.type === "attraction" ? attractions : f.options!;
    el = (
      <select {...common} defaultValue={val} className="input">
        {f.type !== "select" && !f.required && <option value="">—</option>}
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  } else {
    const type = { text: "text", date: "date", time: "time", number: "number", money: "number", zoned: "datetime-local" }[f.type as string] ?? "text";
    el = <input {...common} type={type} step={f.type === "money" ? "0.01" : undefined} inputMode={f.type === "money" ? "decimal" : undefined} defaultValue={val} className="input" />;
  }
  return <label className={`field ${f.half ? "" : "col-span-2"}`}><span>{f.label}</span>{el}</label>;
}

/** Add or edit form for any entity in ENTITIES, collapsed behind a button. */
export function EntityForm({ entity, row, travellers = [], attractions = [], back, open, addLabel }: {
  entity: EntityName; row?: Record<string, any>; travellers?: Opt[]; attractions?: Opt[]; back?: string; open?: boolean; addLabel?: string;
}) {
  const def = ENTITIES[entity];
  return (
    <details open={open} className={row ? "" : "mb-4"}>
      <summary className={row ? "inline-flex items-center gap-1 text-lagoon t-label min-h-9" : "btn btn-ghost w-full"}>
        {row ? <><Pencil size={14} aria-hidden />Edit</> : <><Plus size={18} aria-hidden />{addLabel ?? `Add ${def.label}`}</>}
      </summary>
      <form action={saveEntity} className="card mt-3 grid grid-cols-2 gap-3">
        <input type="hidden" name="_entity" value={entity} />
        {row && <input type="hidden" name="_id" value={row.id} />}
        {back && <input type="hidden" name="_back" value={back} />}
        {def.fields.map((f) => <Input key={f.name} f={f} row={row} travellers={travellers} attractions={attractions} />)}
        <div className="col-span-2 flex gap-2 justify-end pt-1">
          <button className="btn btn-sm">{row ? "Save" : `Add ${def.label}`}</button>
        </div>
      </form>
      {row && (
        <form action={deleteEntity} className="mt-2 flex justify-end">
          <input type="hidden" name="_entity" value={entity} />
          <input type="hidden" name="_id" value={row.id} />
          {back && <input type="hidden" name="_back" value={back} />}
          <button className="btn btn-sm btn-danger">Delete {def.label}</button>
        </form>
      )}
    </details>
  );
}

export function ErrorNote({ error }: { error?: string }) {
  return error ? <p role="alert" className="card !bg-danger text-sand-50 mb-4 t-label">{error}</p> : null;
}
