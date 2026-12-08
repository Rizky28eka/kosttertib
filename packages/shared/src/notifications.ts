export const NOTIFICATION_TYPES = [
  "invoice",
  "payment",
  "ticket",
  "booking",
  "handover",
  "agreement",
  "announcement",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_LABEL: Record<NotificationType, string> = {
  invoice: "Tagihan",
  payment: "Pembayaran",
  ticket: "Keluhan",
  booking: "Pemesanan",
  handover: "Serah terima",
  agreement: "Perjanjian",
  announcement: "Pengumuman",
};
