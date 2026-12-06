import { loadDotenv } from "./_env";
loadDotenv();
const { env } = await import("../src/server/env");
const { getDb } = await import("../src/server/db/client");
const { startWorker } = await import("../src/server/jobs");

const boss = await startWorker(env().DATABASE_URL, getDb());
console.log(
  "Worker berjalan: tagihan bulanan dijadwalkan (tgl 1, 01:00 WIB). Ctrl+C untuk berhenti.",
);
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    await boss.stop();
    process.exit(0);
  });
}
