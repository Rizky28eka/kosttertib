import { loadDotenv } from "./_env";
loadDotenv();
const { createDb } = await import("../src/server/db/client");
const { env } = await import("../src/server/env");
const { dropAll } = await import("../src/server/db/reset");

if (env().NODE_ENV === "production") throw new Error("db:down ditolak di produksi.");
const { pool } = createDb(env().DATABASE_URL);
await dropAll(pool);
await pool.end();
console.log("Skema dan riwayat migrasi dihapus (rollback penuh).");
