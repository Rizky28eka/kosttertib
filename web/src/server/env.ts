import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z
    .string({ error: "DATABASE_URL wajib diisi (PostgreSQL)" })
    .min(1, "DATABASE_URL wajib diisi (PostgreSQL)"),
  AUTH_SECRET: z
    .string({ error: "AUTH_SECRET wajib diisi (openssl rand -hex 32)" })
    .min(32, "AUTH_SECRET wajib diisi, minimal 32 karakter (openssl rand -hex 32)"),
  // Integrasi: mati secara bawaan (kill switch). Kunci hanya dari lingkungan, tidak pernah di repositori.
  WHATSAPP_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_ID: z.string().optional(),
  MIDTRANS_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  MIDTRANS_SERVER_KEY: z.string().optional(),
  MIDTRANS_BASE_URL: z.string().default("https://api.sandbox.midtrans.com"),
  // Masuk sosial (T3.1c): mati secara bawaan. ID klien bukan rahasia, tetap diatur lewat lingkungan.
  GOOGLE_SIGNIN_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  GOOGLE_CLIENT_IDS: z.string().default(""),
  APPLE_SIGNIN_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  APPLE_CLIENT_IDS: z.string().default(""),
  UPLOAD_DIR: z.string().default("uploads"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type Env = z.infer<typeof schema>;

/** Memuat dan memvalidasi variabel lingkungan; melempar galat jelas bila ada yang kurang. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  // `NAMA=` di .env berarti "tidak diisi", bukan teks kosong; tanpa ini nilai bawaan terlewati.
  const filled = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ""));
  const result = schema.safeParse(filled);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(
      `Konfigurasi tidak valid. Periksa .env (lihat .env.example):\n${lines.join("\n")}`,
    );
  }
  return result.data;
}

let cached: Env | undefined;
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
