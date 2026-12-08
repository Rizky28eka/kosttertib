import { describe, expect, it, vi } from "vitest";
import { ROLES } from "@kosttertib/shared";
import { menuFor, tabsFor } from "./menu";
import {
  agreementCards,
  bookingCards,
  handoverCards,
  paymentCards,
  ticketCards,
  vacantCards,
  type Api,
} from "./cards";

const keys = (role: (typeof ROLES)[number]) => menuFor(role).map((m) => m.key);

describe("menu dan tab mengikuti matriks izin", () => {
  it("tiap peran hanya melihat yang diizinkan", () => {
    expect(keys("tenant")).toEqual(["serah-terima", "kontrak", "pembayaran", "data-saya"]);
    expect(keys("prospect")).toEqual(["pemesanan", "data-saya"]);
    expect(keys("technician")).toEqual(["data-saya"]);
    for (const r of ["owner", "manager"] as const)
      expect(keys(r)).toEqual(["serah-terima", "kontrak", "pemesanan", "pembayaran", "data-saya"]);
    expect(tabsFor("prospect")).toEqual(["beranda", "pengaturan"]);
    expect(tabsFor("technician")).toEqual(["beranda", "tiket", "pengaturan"]);
    expect(tabsFor("tenant")).toEqual(["beranda", "tagihan", "tiket", "pengaturan"]);
  });
});

const api = () => {
  const call = () => ({ mutate: vi.fn(async () => ({})) });
  return {
    handovers: { confirm: call(), override: call() },
    agreements: { sign: call(), cancel: call() },
    bookings: { confirmDp: call(), cancel: call(), create: call() },
    payments: { review: call() },
    tickets: { updateStatus: call() },
  } as unknown as Api;
};
const labels = (cards: { actions: { label: string }[] }[]) =>
  cards.flatMap((c) => c.actions.map((a) => a.label));

const handover = {
  id: "h1",
  type: "checkout" as const,
  roomNumber: "101",
  tenantName: "Andi",
  items: [{ name: "Lemari", condition: "damaged" as const, note: "retak", photoIds: ["f"] }],
  deductionAmount: 100_000,
  confirmedAt: null,
  overriddenAt: null,
  overrideReason: null,
};

describe("serah terima", () => {
  it("penghuni menyetujui; pemilik memaksa dengan alasan; pengelola hanya melihat", async () => {
    const a = api();
    expect(labels(handoverCards([handover], "tenant", a))).toEqual(["Setujui daftar ini"]);
    expect(labels(handoverCards([handover], "manager", a))).toEqual([]);
    const [owner] = handoverCards([handover], "owner", a);
    expect(owner!.actions[0]!.fields!.map((f) => f.key)).toEqual(["reason"]);
    await owner!.actions[0]!.run({ reason: "Penghuni tidak merespons" });
    expect(a.handovers.override.mutate).toHaveBeenCalledWith({
      id: "h1",
      reason: "Penghuni tidak merespons",
    });
    expect(owner!.lines.join(" ")).toContain("Lemari: Rusak (retak)");
  });
  it("yang sudah diputuskan tidak punya tindakan", () => {
    const done = { ...handover, confirmedAt: new Date() };
    expect(labels(handoverCards([done], "tenant", api()))).toEqual([]);
  });
});

describe("kontrak digital", () => {
  const agreement = {
    id: "a1",
    status: "pending" as const,
    roomNumber: "103",
    tenantName: "Sari",
    startDate: "2027-01-01",
    endDate: "2027-12-31",
    rent: 900_000,
    documentText: "Pasal 1",
    documentHash: "h".repeat(64),
  };
  it("tanda tangan mengirim sidik isi yang dibaca", async () => {
    const a = api();
    const [card] = agreementCards([agreement], "tenant", a);
    expect(card!.document).toBe("Pasal 1");
    await card!.actions[0]!.run({ fullName: "Sari", password: "rahasia123" });
    expect(a.agreements.sign.mutate).toHaveBeenCalledWith({
      id: "a1",
      documentHash: agreement.documentHash,
      fullName: "Sari",
      password: "rahasia123",
    });
    expect(card!.actions[0]!.fields!.find((f) => f.key === "password")!.secure).toBe(true);
  });
  it("pengelola hanya bisa membatalkan draf", () => {
    expect(labels(agreementCards([agreement], "manager", api()))).toEqual(["Batalkan draf"]);
  });
});

describe("pemesanan, pembayaran, keluhan", () => {
  const booking = {
    id: "b1",
    status: "pending_dp" as const,
    roomNumber: "102",
    applicantName: "Calon",
    dpAmount: 200_000,
    dpOutcome: null,
  };
  it("pengelola menandai uang muka; calon hanya membatalkan", () => {
    expect(labels(bookingCards([booking], "manager", api()))).toEqual([
      "Tandai uang muka diterima",
      "Batalkan",
    ]);
    expect(labels(bookingCards([booking], "prospect", api()))).toEqual(["Batalkan"]);
  });
  it("calon diperingatkan bahwa uang muka hangus", () => {
    const [c] = bookingCards([{ ...booking, status: "confirmed" }], "prospect", api());
    expect(c!.lines.join(" ")).toContain("hangus");
    expect(c!.actions[0]!.confirm).toContain("hangus");
  });
  it("kamar kosong hanya bisa dipesan calon", async () => {
    const a = api();
    const room = { id: "r1", number: "102", type: "AC", priceMonthly: 900_000, facilities: ["AC"] };
    expect(labels(vacantCards([room], "manager", a))).toEqual([]);
    await vacantCards([room], "prospect", a)[0]!.actions[0]!.run({});
    expect(a.bookings.create.mutate).toHaveBeenCalledWith({ roomId: "r1" });
  });
  it("hanya pengelola/pemilik yang memeriksa pembayaran tertunda", () => {
    const row = {
      payment: {
        id: "p1",
        amount: 500_000,
        status: "pending" as const,
        method: "transfer",
        proofFileId: null,
      },
      period: "2026-12",
      roomNumber: "101",
    };
    expect(labels(paymentCards([row], "manager", api()))).toEqual(["Konfirmasi", "Tolak"]);
    expect(labels(paymentCards([row], "tenant", api()))).toEqual([]);
  });
  it("status keluhan maju selangkah; penghuni tidak bisa mengubah", async () => {
    const a = api();
    const t = { id: "t1", title: "Keran", description: "", status: "open" as const };
    expect(labels(ticketCards([t], "tenant", a))).toEqual([]);
    await ticketCards([t], "technician", a)[0]!.actions[0]!.run({});
    expect(a.tickets.updateStatus.mutate).toHaveBeenCalledWith({ id: "t1", status: "in_progress" });
  });
});
