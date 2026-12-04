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

/** Split a SQL file into statements. Drops -- comments first (none of ours contain -- inside strings). */
export function statements(sqlText) {
  return sqlText.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n")
    .split(";").map((s) => s.trim()).filter(Boolean);
}

export async function connect() {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
    const db = new PGlite(url.slice("pglite:".length), { extensions: { pgcrypto } });
    return {
      query: (s, p) => db.query(s, p),
      transaction: (stmts) => db.transaction(async (tx) => { for (const s of stmts) await tx.query(s); }),
      end: () => db.close(),
    };
  }
  // Neon over HTTPS: works anywhere fetch works, including behind proxies.
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url, { fullResults: true });
  return {
    query: (s, p) => sql.query(s, p ?? []),
    transaction: (stmts) => sql.transaction(stmts.map((s) => sql.query(s))),
    end: async () => {},
  };
}
