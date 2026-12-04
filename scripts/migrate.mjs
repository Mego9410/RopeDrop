// Applies drizzle/*.sql in name order, once each. Tracks applied files in _migration.
import { readdirSync, readFileSync } from "node:fs";
import { connect } from "./db.mjs";

const db = await connect();
await db.exec("create table if not exists _migration (name text primary key, applied_at timestamptz not null default now())");
const done = new Set((await db.query("select name from _migration")).rows.map((r) => r.name));
for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) continue;
  console.log("applying", f);
  await db.exec(`begin;\n${readFileSync(`drizzle/${f}`, "utf8")}\ninsert into _migration (name) values ('${f}');\ncommit;`);
}
console.log("migrations up to date");
await db.end();
