// Applies drizzle/*.sql in name order, once each, each file in one transaction. Tracks applied files in _migration.
import { readdirSync, readFileSync } from "node:fs";
import { connect, statements } from "./db.mjs";

const db = await connect();
await db.query("create table if not exists _migration (name text primary key, applied_at timestamptz not null default now())");
const done = new Set((await db.query("select name from _migration")).rows.map((r) => r.name));
for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(f)) continue;
  console.log("applying", f);
  await db.transaction([...statements(readFileSync(`drizzle/${f}`, "utf8")), `insert into _migration (name) values ('${f}')`]);
}
console.log("migrations up to date");
await db.end();
