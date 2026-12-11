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
  /** QRIS tiruan untuk sandbox/peragaan: tagihan bisa lunas tanpa uang sungguhan. */
  PAYMENT_SIMULATION: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /** Push tiruan: pengiriman dicatat berhasil tanpa menyentuh perangkat. Belum ada penyedia nyata. */
  PUSH_SIMULATION: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /**
   * Instalasi demo (T2d.14): tombol "Coba demo", spanduk, dan reset harian yang MENGOSONGKAN seluruh
   * basis data. Hanya untuk instalasi terpisah yang tidak berisi data sungguhan.
   */
  DEMO_MODE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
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
  // Email (atur ulang kata sandi). Tanpa SMTP_HOST email tidak dikirim.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  /** Alamat publik untuk tautan di email. */
  APP_URL: z.string().url().optional(),
  UPLOAD_DIR: z.string().default("uploads"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type Env = z.infer<typeof schema> & { APP_URL: string };

/** Memuat dan memvalidasi variabel lingkungan; melempar galat jelas bila ada yang kurang. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  // `NAMA=` di .env berarti "tidak diisi", bukan teks kosong; tanpa ini nilai bawaan terlewati.
  const filled = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ""));
  const result = schema
    .refine((e) => !(e.PAYMENT_SIMULATION && e.MIDTRANS_ENABLED), {
      path: ["PAYMENT_SIMULATION"],
      message: "Tidak boleh aktif bersama MIDTRANS_ENABLED",
    })
    .refine((e) => !(e.DEMO_MODE && e.MIDTRANS_ENABLED), {
      path: ["DEMO_MODE"],
      message: "Instalasi demo tidak boleh memakai MIDTRANS_ENABLED",
    })
    .refine((e) => !(e.DEMO_MODE && e.WHATSAPP_ENABLED), {
      path: ["DEMO_MODE"],
      message: "Instalasi demo tidak boleh memakai WHATSAPP_ENABLED",
    })
    .refine((e) => !e.SMTP_HOST || e.MAIL_FROM, {
      path: ["MAIL_FROM"],
      message: "MAIL_FROM wajib diisi bila SMTP_HOST dipakai",
    })
    .safeParse(filled);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(
      `Konfigurasi tidak valid. Periksa .env (lihat .env.example):\n${lines.join("\n")}`,
    );
  }
  // Tautan di email: di pengembangan menunjuk mesin ini, selain itu situs publik.
  const APP_URL =
    result.data.APP_URL ??
    (result.data.NODE_ENV === "development"
      ? "http://localhost:3000"
      : "https://kosttertib.hellobolo.id");
  return { ...result.data, APP_URL };
}

let cached: Env | undefined;
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

/** Hanya untuk tes yang mengganti variabel lingkungan. */
export function resetEnv() {
  cached = undefined;
}
