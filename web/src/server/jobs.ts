import { PgBoss } from "pg-boss";
import type { Db } from "./db/client";
import { currentPeriod, generateMonthlyInvoices } from "./services/invoicing";

export const MONTHLY_INVOICE_QUEUE = "generate-monthly-invoices";

/**
 * Isi pekerjaan bulanan. Idempoten: dijalankan dua kali (retry, pemulihan, dua worker)
 * tidak menggandakan tagihan karena batasan unik di basis data.
 */
export async function runMonthlyInvoiceJob(db: Db, data?: { period?: string }, now = new Date()) {
  return generateMonthlyInvoices(db, data?.period ?? currentPeriod(now));
}

/** Menjadwalkan pembuatan tagihan setiap tanggal 1 pukul 01:00 WIB. */
export async function startWorker(connectionString: string, db: Db) {
  const boss = new PgBoss(connectionString);
  boss.on("error", (e) => console.error("[pg-boss]", e));
  await boss.start();
  await boss.createQueue(MONTHLY_INVOICE_QUEUE);
  await boss.schedule(MONTHLY_INVOICE_QUEUE, "0 1 1 * *", {}, { tz: "Asia/Jakarta" });
  await boss.work<{ period?: string }>(MONTHLY_INVOICE_QUEUE, async (jobs) => {
    for (const job of jobs) {
      const r = await runMonthlyInvoiceJob(db, job.data);
      console.log(`[job] tagihan ${r.period}: ${r.created} dibuat`);
    }
  });
  return boss;
}
