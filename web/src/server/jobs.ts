import { PgBoss } from "pg-boss";
import type { Db } from "./db/client";
import { applyLateFees, currentPeriod, generateMonthlyInvoices } from "./services/invoicing";
import { sendOverdueReminders } from "./services/reminders";
import { getWhatsApp, type WhatsAppPort } from "./integrations/whatsapp";
import { beat, HEARTBEAT_MS } from "./services/health";
import { expireBookings } from "./services/bookings";
import { renewContracts } from "./services/renewals";
import { deliverPending } from "./services/notifications";
import { resetDemo } from "./services/demo";
import { env } from "./env";
import { randomBytes } from "node:crypto";

export const MONTHLY_INVOICE_QUEUE = "generate-monthly-invoices";
export const DAILY_QUEUE = "daily-overdue";
export const BOOKING_QUEUE = "expire-bookings";
export const DELIVERY_QUEUE = "deliver-notifications";
export const DEMO_RESET_QUEUE = "reset-demo";

const todayJakarta = (now: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);

/** Harian: hitung denda lalu kirim pengingat (bila WhatsApp aktif). Idempoten. */
export async function runDailyJob(db: Db, now = new Date(), wa: WhatsAppPort = getWhatsApp()) {
  const today = todayJakarta(now);
  const renewals = await renewContracts(db, today);
  const fees = await applyLateFees(db, today);
  const reminders = await sendOverdueReminders(db, wa, today);
  return { today, renewals, fees, reminders };
}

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
  await boss.createQueue(BOOKING_QUEUE);
  await boss.schedule(BOOKING_QUEUE, "*/10 * * * *", {}, { tz: "Asia/Jakarta" });
  await boss.work(BOOKING_QUEUE, async () => {
    const n = await expireBookings(db);
    if (n > 0) console.log(`[job] pemesanan kedaluwarsa: ${n}`);
  });
  await boss.createQueue(DELIVERY_QUEUE);
  await boss.schedule(DELIVERY_QUEUE, "* * * * *", {}, { tz: "Asia/Jakarta" });
  await boss.work(DELIVERY_QUEUE, async () => {
    await deliverPending(db);
  });
  if (env().DEMO_MODE) {
    // Instalasi demo: kosongkan dan isi ulang tiap hari pukul 03.00 WIB. Tanpa cadangan.
    await boss.createQueue(DEMO_RESET_QUEUE);
    await boss.schedule(DEMO_RESET_QUEUE, "0 3 * * *", {}, { tz: "Asia/Jakarta" });
    await boss.work(DEMO_RESET_QUEUE, async () => {
      // Masuk demo tanpa kata sandi; kata sandi akun demo acak dan tidak diketahui siapa pun.
      await resetDemo(db, randomBytes(24).toString("hex"));
      console.log("[job] data demo direset");
    });
  }
  await boss.createQueue(DAILY_QUEUE);
  await boss.schedule(DAILY_QUEUE, "0 9 * * *", {}, { tz: "Asia/Jakarta" });
  await boss.work(DAILY_QUEUE, async () => {
    const r = await runDailyJob(db);
    console.log(
      `[job] harian ${r.today}: denda diperbarui ${r.fees.updated}, pengingat terkirim ${r.reminders.sent}`,
    );
  });
  await boss.work<{ period?: string }>(MONTHLY_INVOICE_QUEUE, async (jobs) => {
    for (const job of jobs) {
      const r = await runMonthlyInvoiceJob(db, job.data);
      console.log(`[job] tagihan ${r.period}: ${r.created} dibuat`);
    }
  });
  // Detak untuk /api/health; kegagalan sesaat tidak boleh mematikan worker.
  const pulse = () => beat(db).catch((e) => console.error("[detak]", e));
  await pulse();
  const timer = setInterval(pulse, HEARTBEAT_MS);
  boss.on("stopped", () => clearInterval(timer));
  return boss;
}
