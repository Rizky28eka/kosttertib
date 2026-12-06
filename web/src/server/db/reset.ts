import type { Pool } from "pg";

/**
 * "Turun" penuh: menghapus semua objek aplikasi dan riwayat migrasi.
 * Drizzle tidak punya migrasi turun per langkah; rollback di sini selalu menyeluruh.
 */
export async function dropAll(pool: Pool) {
  await pool.query(`
    drop schema if exists public cascade;
    drop schema if exists drizzle cascade;
    create schema public;
  `);
}
