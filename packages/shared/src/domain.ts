import { z } from "zod";

export const ROOM_STATUSES = ["available", "occupied", "maintenance"] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];
export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = {
  available: "Kosong",
  occupied: "Terisi",
  maintenance: "Perbaikan",
};

export const INVOICE_STATUSES = ["unpaid", "paid", "cancelled"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_STATUSES = ["pending", "confirmed", "rejected"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["transfer", "cash"] as const;

export const TICKET_STATUSES = ["open", "in_progress", "done"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Baru",
  in_progress: "Dikerjakan",
  done: "Selesai",
};
export const TICKET_CATEGORIES = [
  "water",
  "electric",
  "furniture",
  "internet",
  "cleanliness",
  "other",
] as const;
export const TICKET_CATEGORY_LABEL: Record<(typeof TICKET_CATEGORIES)[number], string> = {
  water: "Air",
  electric: "Listrik",
  furniture: "Perabot",
  internet: "Internet",
  cleanliness: "Kebersihan",
  other: "Lainnya",
};

/** Transisi status tiket yang sah. */
export const TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ["in_progress"],
  in_progress: ["done", "open"],
  done: [],
};

export const DEPOSIT_STATUSES = ["held", "returned", "forfeited"] as const;

/** Periode tagihan, mis. "2026-07". */
export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Periode harus YYYY-MM");
/** Tanggal kalender tanpa jam, mis. "2026-07-31". */
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD");
/** Nominal rupiah bulat, tidak negatif. */
export const rupiahSchema = z.number().int().min(0).max(1_000_000_000);

export const passwordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter")
  .max(128)
  .regex(/[A-Za-z]/, "Kata sandi harus memuat huruf")
  .regex(/\d/, "Kata sandi harus memuat angka");
export const emailSchema = z.string().trim().toLowerCase().email("Email tidak valid").max(200);

export function formatRupiah(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}

/** Batas hari jatuh tempo: 28 agar valid di semua bulan. */
export const MAX_DUE_DAY = 28;

/** Ukuran kisi denah per lantai. */
export const FLOOR_GRID = { cols: 8, rows: 12 } as const;

export const HANDOVER_CONDITIONS = ["good", "damaged", "missing"] as const;
export type HandoverCondition = (typeof HANDOVER_CONDITIONS)[number];
export const HANDOVER_CONDITION_LABEL: Record<HandoverCondition, string> = {
  good: "Baik",
  damaged: "Rusak",
  missing: "Tidak ada",
};
export type HandoverItem = {
  name: string;
  condition: HandoverCondition;
  note: string;
  photoIds: string[];
};
