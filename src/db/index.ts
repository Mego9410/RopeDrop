import "server-only";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

export type DB = NeonHttpDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __db?: DB };

async function make(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (url.startsWith("pglite:")) {
    // Local development without Postgres. Never used on Vercel.
    const { PGlite } = await import("@electric-sql/pglite");
    const { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
    const { drizzle } = await import("drizzle-orm/pglite");
    const client = new PGlite(url.slice("pglite:".length), { extensions: { pgcrypto } });
    return drizzle(client, { schema }) as unknown as DB;
  }
  return drizzleNeon(neon(url), { schema });
}

let pending: Promise<DB> | undefined;
export async function getDb(): Promise<DB> {
  if (globalForDb.__db) return globalForDb.__db;
  pending ??= make().then((d) => (globalForDb.__db = d));
  return pending;
}

export { schema };
