import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:net";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { callerFor, db, makeWorld } from "../test/helpers";
import { schema } from "./db/client";
import { consoleMailer, createSmtpMailer, mailerFromEnv, setMailer } from "./mailer";
import { login } from "./services/auth";
import { parseEnv } from "./env";

/** Server SMTP minimal untuk membuktikan email benar-benar terkirim lewat protokolnya. */
const inbox: string[] = [];
let smtp: Server;

beforeAll(async () => {
  smtp = createServer((socket) => {
    let data: string | null = null;
    socket.write("220 tiruan\r\n");
    socket.on("data", (chunk) => {
      for (const line of chunk.toString().split(/(?<=\r\n)/)) {
        if (data !== null) {
          if (line === ".\r\n") {
            inbox.push(data);
            data = null;
            socket.write("250 diterima\r\n");
          } else data += line;
        } else if (/^DATA/i.test(line)) {
          data = "";
          socket.write("354 lanjut\r\n");
        } else if (/^QUIT/i.test(line)) socket.end("221 sampai jumpa\r\n");
        else if (line.trim()) socket.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((r) => smtp.listen(0, "127.0.0.1", r));
  const { port } = smtp.address() as AddressInfo;
  setMailer(
    createSmtpMailer({ host: "127.0.0.1", port, from: "KostTertib <no-reply@contoh.test>" }),
  );
});

afterAll(() => {
  setMailer(consoleMailer);
  smtp.close();
});

const waitMail = async (n: number) => {
  for (let i = 0; i < 100 && inbox.length < n; i++) await new Promise((r) => setTimeout(r, 50));
};
/** Isi quoted-printable dikembalikan ke teks biasa. */
const decode = (raw: string) => raw.replace(/=\r\n/g, "").replace(/=3D/g, "=");

describe("atur ulang kata sandi lewat email", () => {
  it("email terkirim, tautannya mengubah sandi, dan sesi lama dicabut", async () => {
    inbox.length = 0;
    const w = await makeWorld();
    const before = await login(db, { email: w.owner.email, password: "rahasia123" });
    await callerFor(null).auth.requestPasswordReset({ email: w.owner.email });
    await waitMail(1);
    const mail = decode(inbox[0]!);
    expect(mail).toContain(`To: ${w.owner.email}`);
    const token = mail.match(/\/reset#token=([A-Za-z0-9_-]+)/)![1]!;
    await callerFor(null).auth.resetPassword({ token, next: "sandi-baru-789" });
    await expect(
      login(db, { email: w.owner.email, password: "sandi-baru-789" }),
    ).resolves.toBeTruthy();
    await expect(callerFor(w.owner, before.tokens.accessToken).auth.me()).resolves.toBeTruthy(); // konteks buatan tes
    const sessions = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, w.owner.id));
    expect(sessions).toHaveLength(1); // hanya sesi dari masuk setelah ganti sandi
  });

  it("email tak terdaftar: jawaban sama, tidak ada email", async () => {
    inbox.length = 0;
    await expect(
      callerFor(null).auth.requestPasswordReset({ email: "tidak-ada@contoh.test" }),
    ).resolves.toEqual({ ok: true });
    await new Promise((r) => setTimeout(r, 300));
    expect(inbox).toHaveLength(0);
  });

  it("paling banyak tiga email per akun per jam", async () => {
    inbox.length = 0;
    const w = await makeWorld();
    for (let i = 0; i < 5; i++)
      await callerFor(null).auth.requestPasswordReset({ email: w.manager.email });
    await waitMail(3);
    await new Promise((r) => setTimeout(r, 300));
    expect(inbox).toHaveLength(3);
  });

  it("server email mati tidak membocorkan apa pun dan tidak menggagalkan permintaan", async () => {
    setMailer(createSmtpMailer({ host: "127.0.0.1", port: 1, from: "a@contoh.test" }));
    const w = await makeWorld();
    await expect(
      callerFor(null).auth.requestPasswordReset({ email: w.owner.email }),
    ).resolves.toEqual({ ok: true });
  });

  it("mode pengembangan tanpa SMTP: email aktif, dicetak ke terminal, tautan ke localhost", async () => {
    const base = { DATABASE_URL: "postgres://x/y", AUTH_SECRET: "a".repeat(32) };
    const dev = mailerFromEnv(parseEnv(base), true);
    expect(dev.enabled).toBe(true);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await dev.send("a@contoh.test", "Judul", "http://localhost:3000/reset#token=abc");
    expect(log.mock.calls[0]![0]).toContain("http://localhost:3000/reset#token=abc");
    log.mockRestore();
    // Produksi dan pengujian tidak pernah mencetak isi email.
    expect(mailerFromEnv(parseEnv(base), false).enabled).toBe(false);
    expect(parseEnv({ ...base, NODE_ENV: "development" }).APP_URL).toBe("http://localhost:3000");
    expect(parseEnv({ ...base, NODE_ENV: "production" }).APP_URL).toMatch(/^https:/);
    expect(
      parseEnv({ ...base, NODE_ENV: "development", APP_URL: "https://x.contoh.test" }).APP_URL,
    ).toBe("https://x.contoh.test");
  });

  it("tanpa konfigurasi SMTP, email dinyatakan belum aktif", () => {
    const base = { DATABASE_URL: "x", AUTH_SECRET: "a".repeat(32) };
    expect(mailerFromEnv(parseEnv(base)).enabled).toBe(false);
    expect(
      mailerFromEnv(
        parseEnv({ ...base, SMTP_HOST: "smtp.contoh.test", MAIL_FROM: "a@contoh.test" }),
      ).enabled,
    ).toBe(true);
    expect(() => parseEnv({ ...base, SMTP_HOST: "smtp.contoh.test" })).toThrow(/MAIL_FROM/);
  });
});
