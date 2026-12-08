import {
  can,
  formatRupiah,
  HANDOVER_CONDITION_LABEL,
  TICKET_STATUS_LABEL,
  type HandoverItem,
  type Role,
  type TicketStatus,
} from "@kosttertib/shared";
import type { api } from "../api/client";
import { longDate, monthLabel } from "../ui/summary";

export type Api = typeof api;
export type FieldSpec = { key: string; label: string; secure?: boolean };
export type CardAction = {
  label: string;
  tone?: "accent" | "dark" | "soft";
  fields?: FieldSpec[];
  /** Bila diisi, pengguna harus mengetuk sekali lagi setelah membaca peringatan ini. */
  confirm?: string;
  run: (values: Record<string, string>) => Promise<unknown>;
};
export type CardModel = {
  id: string;
  title: string;
  badge?: { text: string; tone?: "ok" | "warn" };
  lines: string[];
  document?: string;
  photos?: { id: string; label: string }[];
  actions: CardAction[];
};

export function handoverCards(
  rows: {
    id: string;
    type: "checkin" | "checkout";
    roomNumber: string;
    tenantName: string;
    items: HandoverItem[];
    deductionAmount: number;
    confirmedAt: Date | null;
    overriddenAt: Date | null;
    overrideReason: string | null;
  }[],
  role: Role,
  client: Api,
): CardModel[] {
  return rows.map((h) => {
    const decided = !!(h.confirmedAt || h.overriddenAt);
    const actions: CardAction[] = [];
    if (!decided && can(role, "handover.confirm"))
      actions.push({
        label: "Setujui daftar ini",
        confirm: "Setelah disetujui, isinya tidak bisa diubah.",
        run: () => client.handovers.confirm.mutate({ id: h.id }),
      });
    if (!decided && h.deductionAmount > 0 && can(role, "handover.override"))
      actions.push({
        label: "Berlakukan potongan",
        tone: "dark",
        fields: [{ key: "reason", label: "Alasan (minimal 10 huruf)" }],
        run: (v) => client.handovers.override.mutate({ id: h.id, reason: v.reason ?? "" }),
      });
    return {
      id: h.id,
      title: `${h.type === "checkin" ? "Masuk" : "Keluar"}, kamar ${h.roomNumber}`,
      badge: h.confirmedAt
        ? { text: "Disetujui", tone: "ok" }
        : h.overriddenAt
          ? { text: "Diberlakukan pemilik", tone: "warn" }
          : { text: "Menunggu persetujuan", tone: "warn" },
      lines: [
        h.tenantName,
        ...h.items.map(
          (i) =>
            `${i.name}: ${HANDOVER_CONDITION_LABEL[i.condition]}${i.note ? ` (${i.note})` : ""}${i.photoIds.length ? `, ${i.photoIds.length} foto` : ""}`,
        ),
        ...(h.type === "checkout" ? [`Potongan deposit ${formatRupiah(h.deductionAmount)}`] : []),
        ...(h.overrideReason ? [`Alasan pemilik: ${h.overrideReason}`] : []),
      ],
      photos: h.items.flatMap((i) =>
        i.photoIds.map((id, n) => ({ id, label: `Foto ${n + 1} ${i.name}` })),
      ),
      actions,
    };
  });
}

const AGREEMENT = {
  pending: { text: "Menunggu tanda tangan", tone: "warn" },
  signed: { text: "Ditandatangani", tone: "ok" },
  cancelled: { text: "Dibatalkan" },
} as const;

export function agreementCards(
  rows: {
    id: string;
    status: keyof typeof AGREEMENT;
    roomNumber: string;
    tenantName: string;
    startDate: string;
    endDate: string;
    rent: number;
    documentText: string;
    documentHash: string;
  }[],
  role: Role,
  client: Api,
): CardModel[] {
  return rows.map((a) => {
    const actions: CardAction[] = [];
    if (a.status === "pending" && can(role, "agreement.sign"))
      actions.push({
        label: "Tandatangani",
        fields: [
          { key: "fullName", label: "Nama lengkap Anda" },
          { key: "password", label: "Kata sandi akun", secure: true },
        ],
        confirm: "Dengan melanjutkan, Anda menyatakan sudah membaca dan menyetujui isinya.",
        run: (v) =>
          client.agreements.sign.mutate({
            id: a.id,
            documentHash: a.documentHash,
            fullName: v.fullName ?? "",
            password: v.password ?? "",
          }),
      });
    if (a.status === "pending" && can(role, "agreement.manage"))
      actions.push({
        label: "Batalkan draf",
        tone: "soft",
        run: () => client.agreements.cancel.mutate({ id: a.id }),
      });
    return {
      id: a.id,
      title: `Kamar ${a.roomNumber}`,
      badge: AGREEMENT[a.status],
      lines: [
        a.tenantName,
        `${longDate(a.startDate)} sampai ${longDate(a.endDate)}`,
        `${formatRupiah(a.rent)} per bulan`,
      ],
      document: a.documentText,
      actions,
    };
  });
}

const BOOKING = {
  pending_dp: { text: "Menunggu uang muka", tone: "warn" },
  confirmed: { text: "Uang muka diterima", tone: "ok" },
  expired: { text: "Kedaluwarsa" },
  cancelled: { text: "Dibatalkan" },
  converted: { text: "Menjadi kontrak", tone: "ok" },
} as const;

export function bookingCards(
  rows: {
    id: string;
    status: keyof typeof BOOKING;
    roomNumber: string;
    applicantName: string;
    dpAmount: number;
    dpOutcome: "forfeited" | "refund_due" | null;
  }[],
  role: Role,
  client: Api,
): CardModel[] {
  const manage = can(role, "booking.manage");
  return rows.map((b) => {
    const open = b.status === "pending_dp" || b.status === "confirmed";
    const forfeits = !manage && b.status === "confirmed";
    const actions: CardAction[] = [];
    if (manage && b.status === "pending_dp")
      actions.push({
        label: "Tandai uang muka diterima",
        run: () => client.bookings.confirmDp.mutate({ id: b.id }),
      });
    if (open)
      actions.push({
        label: "Batalkan",
        tone: "soft",
        confirm: forfeits
          ? "Uang muka Anda akan hangus."
          : manage && b.status === "confirmed"
            ? "Uang muka wajib dikembalikan kepada calon penghuni."
            : "Pemesanan akan dibatalkan.",
        run: () => client.bookings.cancel.mutate({ id: b.id }),
      });
    return {
      id: b.id,
      title: `Kamar ${b.roomNumber}`,
      badge: BOOKING[b.status],
      lines: [
        ...(manage ? [b.applicantName] : []),
        `Uang muka ${formatRupiah(b.dpAmount)}`,
        ...(forfeits ? ["Bila Anda membatalkan, uang muka hangus."] : []),
        ...(b.dpOutcome === "forfeited" ? ["Uang muka hangus"] : []),
        ...(b.dpOutcome === "refund_due" ? ["Uang muka harus dikembalikan"] : []),
      ],
      actions,
    };
  });
}

export function vacantCards(
  rooms: {
    id: string;
    number: string;
    type: string;
    priceMonthly: number;
    facilities: string[];
  }[],
  role: Role,
  client: Api,
): CardModel[] {
  return rooms.map((r) => ({
    id: r.id,
    title: `Kamar ${r.number}, ${r.type}`,
    lines: [`${formatRupiah(r.priceMonthly)} per bulan`, r.facilities.join(", ")].filter(Boolean),
    actions: can(role, "booking.request")
      ? [{ label: "Pesan kamar", run: () => client.bookings.create.mutate({ roomId: r.id }) }]
      : [],
  }));
}

const PAYMENT = {
  pending: { text: "Menunggu pemeriksaan", tone: "warn" },
  confirmed: { text: "Diterima", tone: "ok" },
  rejected: { text: "Ditolak" },
} as const;

export function paymentCards(
  rows: {
    payment: {
      id: string;
      amount: number;
      status: keyof typeof PAYMENT;
      method: string;
      proofFileId: string | null;
    };
    period: string;
    roomNumber: string;
  }[],
  role: Role,
  client: Api,
): CardModel[] {
  return rows.map(({ payment: p, period, roomNumber }) => ({
    id: p.id,
    title: formatRupiah(p.amount),
    badge: PAYMENT[p.status],
    lines: [`Tagihan ${monthLabel(period)}, kamar ${roomNumber}`],
    photos: p.proofFileId ? [{ id: p.proofFileId, label: "Bukti bayar" }] : [],
    actions:
      p.status === "pending" && can(role, "payment.review")
        ? [
            {
              label: "Konfirmasi",
              confirm: "Pastikan uang benar-benar sudah masuk.",
              run: () => client.payments.review.mutate({ id: p.id, decision: "confirm" }),
            },
            {
              label: "Tolak",
              tone: "soft",
              fields: [{ key: "note", label: "Alasan penolakan" }],
              run: (v) =>
                client.payments.review.mutate({
                  id: p.id,
                  decision: "reject",
                  note: v.note ?? "",
                }),
            },
          ]
        : [],
  }));
}

const NEXT = { open: "in_progress", in_progress: "done" } as const;

export function ticketCards(
  rows: { id: string; title: string; description: string; status: TicketStatus }[],
  role: Role,
  client: Api,
): CardModel[] {
  return rows.map((t) => {
    const next = t.status === "done" ? null : NEXT[t.status];
    return {
      id: t.id,
      title: t.title,
      badge: {
        text: TICKET_STATUS_LABEL[t.status],
        tone: t.status === "done" ? "ok" : t.status === "in_progress" ? "warn" : undefined,
      },
      lines: t.description ? [t.description] : [],
      actions:
        next && can(role, "ticket.updateStatus")
          ? [
              {
                label: next === "done" ? "Tandai selesai" : "Mulai kerjakan",
                run: () => client.tickets.updateStatus.mutate({ id: t.id, status: next }),
              },
            ]
          : [],
    };
  });
}

/** Antrean kamar penuh. Pengelola mengatur prioritas dan menawarkan kamar yang kosong. */
export function waitlistCards(
  entries: {
    id: string;
    propertyId: string;
    propertyName: string;
    applicantName: string;
    position: number;
    priority: number;
  }[],
  vacant: { id: string; number: string; propertyId: string }[],
  role: Role,
  client: Api,
): CardModel[] {
  const manage = can(role, "booking.manage");
  return entries.map((e) => ({
    id: e.id,
    title: e.propertyName,
    badge: { text: `Urutan ${e.position}`, tone: "warn" },
    lines: [
      ...(manage ? [e.applicantName] : []),
      ...(e.priority > 0 ? [`Prioritas ${e.priority}`] : []),
    ],
    actions: [
      ...(manage
        ? [
            ...vacant
              .filter((r) => r.propertyId === e.propertyId)
              .map((r): CardAction => ({
                label: `Tawarkan kamar ${r.number}`,
                confirm: `${e.applicantName} akan mendapat pemesanan kamar ${r.number}.`,
                run: () => client.bookings.offer.mutate({ entryId: e.id, roomId: r.id }),
              })),
            {
              label: "Ubah prioritas",
              tone: "soft" as const,
              fields: [{ key: "priority", label: "Prioritas 0 sampai 10" }],
              run: async (v: Record<string, string>) => {
                const priority = Number(v.priority);
                if (!Number.isInteger(priority) || priority < 0 || priority > 10)
                  throw new Error("Prioritas harus angka 0 sampai 10");
                return client.bookings.setPriority.mutate({ id: e.id, priority });
              },
            },
          ]
        : []),
      {
        label: manage ? "Hapus dari antrean" : "Keluar dari antrean",
        tone: "soft",
        confirm: "Posisi di antrean akan hilang.",
        run: () => client.bookings.leaveWaitlist.mutate({ id: e.id }),
      },
    ],
  }));
}

export function joinCards(properties: { id: string; name: string }[], client: Api): CardModel[] {
  return properties.map((p) => ({
    id: `join-${p.id}`,
    title: p.name,
    lines: ["Daftar tunggu: kami catat urutan Anda bila kamar yang cocok belum ada."],
    actions: [
      {
        label: "Masuk daftar tunggu",
        run: () => client.bookings.joinWaitlist.mutate({ propertyId: p.id }),
      },
    ],
  }));
}
