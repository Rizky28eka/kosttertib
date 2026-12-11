import { loadDotenv } from "./_env";
loadDotenv();
const { env } = await import("../src/server/env");
const { createDb } = await import("../src/server/db/client");
const { seedDemo } = await import("../src/server/services/demo");
const { users } = await import("../src/server/db/schema");
const { eq } = await import("drizzle-orm");

// Data fiktif untuk pengembangan lokal. Kata sandi demo bukan rahasia dan hanya untuk basis data lokal.
if (env().NODE_ENV === "production" && !env().DEMO_MODE)
  throw new Error("Seed ditolak di produksi (kecuali instalasi demo: DEMO_MODE=true).");
const PASSWORD = process.env.SEED_PASSWORD ?? "demo12345";
const { db, pool } = createDb(env().DATABASE_URL);

const exists = await db
  .select()
  .from(users)
  .where(eq(users.email, "pemilik@demo.kosttertib.test"))
  .limit(1);
if (exists.length) {
  console.log(
    "Data demo sudah ada; seed dilewati. Jalankan `pnpm --filter @kosttertib/web db:down && db:migrate` untuk mengulang.",
  );
  await pool.end();
  process.exit(0);
}

await seedDemo(db, PASSWORD);

console.log("Seed selesai. Akun demo (kata sandi dari SEED_PASSWORD atau bawaan demo):");
console.log("  pemilik@, pengelola@, teknisi@, penghuni1@, penghuni2@, calon@demo.kosttertib.test");
await pool.end();
