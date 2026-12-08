import { describe, expect, it } from "vitest";
import { greeting, initials, longDate, summarizeInvoices } from "./summary";

const inv = (status: string, total: number, dueDate: string) => ({ status, total, dueDate });

describe("ringkasan beranda", () => {
  it("menjumlah hanya yang belum lunas dan memilih jatuh tempo terdekat", () => {
    const s = summarizeInvoices([
      inv("paid", 500, "2026-01-05"),
      inv("unpaid", 700, "2026-03-05"),
      inv("unpaid", 300, "2026-02-05"),
      inv("cancelled", 900, "2026-01-01"),
    ]);
    expect(s).toEqual({ count: 2, total: 1000, nextDue: "2026-02-05" });
  });
  it("tanpa tunggakan", () => {
    expect(summarizeInvoices([])).toEqual({ count: 0, total: 0, nextDue: null });
  });
  it("tanggal Indonesia, sapaan sesuai jam, dan inisial", () => {
    expect(longDate("2026-02-05")).toBe("5 Februari 2026");
    expect([4, 10, 12, 16, 20].map(greeting)).toEqual([
      "Selamat malam",
      "Selamat pagi",
      "Selamat siang",
      "Selamat sore",
      "Selamat malam",
    ]);
    expect(initials("  andi   fiktif pratama ")).toBe("AF");
    expect(initials("")).toBe("?");
  });
});
