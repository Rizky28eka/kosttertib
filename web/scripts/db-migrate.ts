import { migrate } from "drizzle-orm/node-postgres/migrator";
import { loadDotenv } from "./_env";
loadDotenv();
const { createDb } = await import("../src/server/db/client");
const { env } = await import("../src/server/env");

const { db, pool } = createDb(env().DATABASE_URL);
await migrate(db, { migrationsFolder: "./drizzle" });
await pool.end();
console.log("Migrasi selesai.");
