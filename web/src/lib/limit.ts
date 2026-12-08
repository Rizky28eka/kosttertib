import { headers } from "next/headers";
import { clientKey, createRateLimiter } from "@/server/lib-rate-limit";

// Batas di aplikasi: Server Action bisa dikirim ke URL mana pun sehingga batas per-path di proxy
// saja bisa dilewati.
const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

export const TOO_MANY = "Terlalu banyak percobaan. Coba lagi sebentar.";

/** false bila alamat ini terlalu sering memanggil aksi autentikasi yang sama. */
export async function allowAuthAttempt(action: string) {
  return limiter(`${action}:${clientKey(await headers())}`);
}
