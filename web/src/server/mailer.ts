import nodemailer from "nodemailer";
import { env, type Env } from "./env";

/** Adaptor email: SMTP bila dikonfigurasi, selain itu hanya dicatat. */
export interface Mailer {
  enabled: boolean;
  send(to: string, subject: string, body: string): Promise<void>;
}

export const consoleMailer: Mailer = {
  enabled: false,
  async send(_to, subject) {
    // Isi dan penerima tidak dicetak: berisi token dan data pribadi.
    console.warn(`[mailer] SMTP belum dikonfigurasi; email "${subject}" tidak dikirim`);
  },
};

export function createSmtpMailer(o: {
  host: string;
  port: number;
  user?: string;
  password?: string;
  from: string;
}): Mailer {
  const local = o.host === "127.0.0.1" || o.host === "localhost";
  const transport = nodemailer.createTransport({
    host: o.host,
    port: o.port,
    secure: o.port === 465,
    // Kredensial tidak pernah dikirim tanpa TLS ke server di luar mesin ini.
    requireTLS: !local && o.port !== 465,
    ignoreTLS: local,
    auth: o.user ? { user: o.user, pass: o.password ?? "" } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return {
    enabled: true,
    async send(to, subject, text) {
      await transport.sendMail({ from: o.from, to, subject, text });
    },
  };
}

/**
 * Hanya untuk `next dev` tanpa SMTP: isi email (termasuk tautan atur ulang) dicetak ke terminal supaya
 * alurnya bisa dicoba. Tidak pernah dipakai di produksi.
 */
export const devMailer: Mailer = {
  enabled: true,
  async send(to, subject, text) {
    console.log(
      `\n===== email (tidak dikirim) =====\nKepada: ${to}\nJudul: ${subject}\n\n${text}\n`,
    );
  },
};

export const mailerFromEnv = (
  e: Env,
  development = process.env.NODE_ENV === "development",
): Mailer =>
  e.SMTP_HOST
    ? createSmtpMailer({
        host: e.SMTP_HOST,
        port: e.SMTP_PORT,
        user: e.SMTP_USER,
        password: e.SMTP_PASSWORD,
        from: e.MAIL_FROM!,
      })
    : development
      ? devMailer
      : consoleMailer;

let current: Mailer | undefined;
export const getMailer = () => (current ??= mailerFromEnv(env()));
export function setMailer(m: Mailer) {
  current = m;
}
