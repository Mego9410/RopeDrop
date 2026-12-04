import { Field } from "./ui";

type T = { title?: string; startDate?: string; endDate?: string; homeAirport?: string | null; currencyHome?: string; currencyTrip?: string };

export function TripFields({ t = {} }: { t?: T }) {
  return (
    <div className="card grid grid-cols-2 gap-3">
      <div className="col-span-2"><Field label="Trip name"><input className="input" name="title" required defaultValue={t.title} placeholder="Florida 2027" /></Field></div>
      <Field label="First day"><input className="input" type="date" name="startDate" required defaultValue={t.startDate} /></Field>
      <Field label="Last day"><input className="input" type="date" name="endDate" required defaultValue={t.endDate} /></Field>
      <Field label="Home airport"><input className="input uppercase" name="homeAirport" maxLength={4} defaultValue={t.homeAirport ?? ""} placeholder="LGW" /></Field>
      <Field label="Home currency">
        <select className="input" name="currencyHome" defaultValue={t.currencyHome ?? "GBP"}>{["GBP", "EUR", "USD"].map((c) => <option key={c}>{c}</option>)}</select>
      </Field>
      <input type="hidden" name="currencyTrip" value={t.currencyTrip ?? "USD"} />
    </div>
  );
}
