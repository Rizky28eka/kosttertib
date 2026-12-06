import { resolve } from "node:path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

/** Basis data uji terpisah (kosttertib_test); dibuat ulang dari migrasi pada setiap proses vitest. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/kosttertib_test";
  if (!/_test(\?|$)/.test(url))
    throw new Error("TEST_DATABASE_URL harus menunjuk basis data berakhiran _test");
  const pool = new Pool({ connectionString: url });
  await pool.query(
    "drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;",
  );
  await migrate(drizzle(pool), { migrationsFolder: resolve(process.cwd(), "drizzle") });
  await pool.end();
}
