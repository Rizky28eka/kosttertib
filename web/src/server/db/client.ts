import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../env";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>["db"];

export function createDb(url: string) {
  const pool = new Pool({ connectionString: url, max: 10 });
  return { pool, db: drizzle(pool, { schema }) };
}

const g = globalThis as unknown as { __kt?: ReturnType<typeof createDb> };

/** Koneksi tunggal per proses (aman terhadap hot reload). */
export function getDb(): Db {
  g.__kt ??= createDb(env().DATABASE_URL);
  return g.__kt.db;
}

export async function closeDb() {
  await g.__kt?.pool.end();
  g.__kt = undefined;
}

export { schema };
