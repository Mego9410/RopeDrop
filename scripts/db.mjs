// Shared connection for the migrate and seed scripts.
// DATABASE_URL=postgres://... (Neon) or pglite:./.pglite (local dev without Postgres).
import { readFileSync, existsSync } from "node:fs";

export function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
    }
  }
}

export async function connect() {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
    const db = new PGlite(url.slice("pglite:".length), { extensions: { pgcrypto } });
    return { exec: (s) => db.exec(s), query: (s, p) => db.query(s, p), end: () => db.close() };
  }
  const { Pool } = await import("@neondatabase/serverless");
  const pool = new Pool({ connectionString: url });
  return { exec: (s) => pool.query(s), query: (s, p) => pool.query(s, p), end: () => pool.end() };
}
