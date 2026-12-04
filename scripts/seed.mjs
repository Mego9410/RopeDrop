// Loads reference attractions and restaurants. Safe to re-run: existing rows (same park + name) are left alone.
import { connect } from "./db.mjs";
import { ATTRACTIONS, RESTAURANTS, IN } from "./seed-data.mjs";

const db = await connect();
let a = 0, r = 0;
for (const [park, rows] of Object.entries(ATTRACTIONS)) {
  for (const [name, land, kind, inches, ll, rs, indoor] of rows) {
    const res = await db.query(
      `insert into attraction (park_id, name, land, kind, min_height_cm, ll_type, rider_switch, indoor)
       select $1,$2,$3,$4,$5,$6,$7,$8 where not exists (select 1 from attraction where park_id=$1 and name=$2)`,
      [park, name, land, kind, inches ? IN(inches) : null, ll, rs, indoor]);
    a += res.rowCount ?? res.affectedRows ?? 0;
  }
}
for (const [name, park, location, type, plan, kids, mobile] of RESTAURANTS) {
  const res = await db.query(
    `insert into restaurant (name, park_id, location, service_type, accepts_plan, has_kids_menu, mobile_order)
     select $1,$2,$3,$4,$5,$6,$7 where not exists (select 1 from restaurant where name=$1)`,
    [name, park, location, type, plan, kids, mobile]);
  r += res.rowCount ?? res.affectedRows ?? 0;
}
console.log(`seeded ${a} attractions, ${r} restaurants`);
await db.end();
