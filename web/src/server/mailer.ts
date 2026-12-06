/** Adaptor email. Implementasi nyata (SMTP/Resend) menyusul di Fase 4; kini hanya log lokal. */
export interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export const consoleMailer: Mailer = {
  async send(to, subject) {
    // Isi email (berisi tautan/token) sengaja tidak dicetak.
    console.log(`[mailer] email "${subject}" ke ${to} (adaptor log, tidak benar-benar terkirim)`);
  },
};

let current: Mailer = consoleMailer;
export const getMailer = () => current;
export function setMailer(m: Mailer) {
  current = m;
}
