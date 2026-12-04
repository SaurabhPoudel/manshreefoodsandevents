import "server-only";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

type DB = MySql2Database<typeof schema>;

const globalForDb = globalThis as unknown as { __db?: DB };

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL);
}

/** Shared MySQL / MariaDB pool (Hostinger databases are MariaDB). */
export function db(): DB {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!globalForDb.__db) {
    const pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: Number(process.env.DATABASE_POOL_SIZE ?? 5),
      timezone: "Z", // store and read every timestamp as UTC
      charset: "utf8mb4",
      connectTimeout: 10_000,
    });
    globalForDb.__db = drizzle(pool, { schema, mode: "default" });
  }
  return globalForDb.__db;
}

export { schema };
