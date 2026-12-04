import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __db?: DB };

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}

/** Shared Postgres connection. Works with Supabase, Neon or any Postgres 14+. */
export function db(): DB {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalForDb.__db) {
    const client = postgres(process.env.DATABASE_URL, {
      max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
      prepare: false, // required for Supabase's transaction pooler
      connect_timeout: 10,
    });
    globalForDb.__db = drizzle(client, { schema });
  }
  return globalForDb.__db;
}

export { schema };
