import { env } from "../env";
import { fetchWithRetry, type FetchFn, type RetryOptions } from "./http";

export type SendResult = { status: "sent" | "disabled"; id?: string };

/** Antarmuka internal; logika bisnis tidak tahu penyedianya (docs/integrasi.md). */
export interface WhatsAppPort {
  send(input: { to: string; text: string; idempotencyKey: string }): Promise<SendResult>;
}

/** Saklar mati: tidak melakukan apa pun, tidak menimbulkan galat. */
export const disabledWhatsApp: WhatsAppPort = { send: async () => ({ status: "disabled" }) };

/** Adaptor tiruan untuk tes: merekam pesan, bisa diatur gagal. */
export function createFakeWhatsApp(opts: { fail?: boolean } = {}) {
  const sent: { to: string; text: string; idempotencyKey: string }[] = [];
  const port: WhatsAppPort & { sent: typeof sent; fail: boolean } = {
    sent,
    fail: opts.fail ?? false,
    async send(input) {
      if (port.fail) throw new Error("WhatsApp tiruan: gagal");
      sent.push(input);
      return { status: "sent", id: `fake-${sent.length}` };
    },
  };
  return port;
}

/** Adaptor WhatsApp Business Cloud API. Belum pernah dicoba ke layanan nyata (tanpa kunci di repo). */
export function createWhatsAppCloud(
  cfg: { token: string; phoneId: string; fetchFn?: FetchFn } & RetryOptions,
): WhatsAppPort {
  return {
    async send({ to, text }) {
      const res = await fetchWithRetry(
        cfg.fetchFn ?? fetch,
        `https://graph.facebook.com/v21.0/${cfg.phoneId}/messages`,
        {
          method: "POST",
          headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to,
            type: "text",
            text: { body: text },
          }),
        },
        cfg,
      );
      if (!res.ok) throw new Error(`WhatsApp menolak (HTTP ${res.status})`);
      const body = (await res.json()) as { messages?: { id: string }[] };
      return { status: "sent", id: body.messages?.[0]?.id };
    },
  };
}

/** Pilih adaptor dari konfigurasi: mati bila saklar mati atau kunci tidak ada. */
export function getWhatsApp(): WhatsAppPort {
  const e = env();
  if (!e.WHATSAPP_ENABLED || !e.WHATSAPP_TOKEN || !e.WHATSAPP_PHONE_ID) return disabledWhatsApp;
  return createWhatsAppCloud({ token: e.WHATSAPP_TOKEN, phoneId: e.WHATSAPP_PHONE_ID });
}
