import { can, type Action, type Role } from "@kosttertib/shared";
import type { IconName } from "../ui/Icon";

export type FeatureKey = "serah-terima" | "kontrak" | "pemesanan" | "pembayaran" | "data-saya";

const FEATURES: { key: FeatureKey; title: string; icon: IconName; action: Action | null }[] = [
  { key: "serah-terima", title: "Serah terima", icon: "camera", action: "handover.list" },
  { key: "kontrak", title: "Kontrak digital", icon: "lock", action: "agreement.list" },
  { key: "pemesanan", title: "Pemesanan kamar", icon: "plus", action: "booking.list" },
  { key: "pembayaran", title: "Pembayaran", icon: "receipt", action: "payment.list" },
  { key: "data-saya", title: "Data pribadi saya", icon: "user", action: null },
];

/** Menu hanya kemudahan; server tetap memeriksa izin pada setiap permintaan. */
export const menuFor = (role: Role) => FEATURES.filter((f) => !f.action || can(role, f.action));

export const featureTitle = (key: string) => FEATURES.find((f) => f.key === key)?.title ?? "";

export const tabsFor = (role: Role) => [
  "beranda",
  ...(can(role, "invoice.list") ? ["tagihan"] : []),
  ...(can(role, "ticket.list") ? ["tiket"] : []),
  "pengaturan",
];
