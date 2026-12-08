import { describe, expect, it } from "vitest";
import { ACTIONS, PERMISSIONS, ROLES, can, scopeFor } from "./roles";
import { periodSchema, passwordSchema } from "./domain";

describe("matriks izin", () => {
  it("lengkap: setiap aksi punya sel untuk setiap peran", () => {
    for (const a of ACTIONS) for (const r of ROLES) expect(PERMISSIONS[a][r]).toBeDefined();
  });
  it("calon penghuni hanya melihat kamar kosong dan mengurus pemesanannya sendiri", () => {
    const allowed = ACTIONS.filter((a) => can("prospect", a));
    expect(allowed).toEqual(["room.list", "booking.list", "booking.request"]);
    expect(scopeFor("prospect", "room.list")).toBe("vacant");
    expect(scopeFor("prospect", "booking.list")).toBe("own");
    expect(can("prospect", "booking.manage")).toBe(false);
  });
  it("teknisi hanya tiket yang ditugaskan", () => {
    expect(scopeFor("technician", "ticket.list")).toBe("assigned");
    expect(scopeFor("technician", "ticket.updateStatus")).toBe("assigned");
    expect(can("technician", "invoice.list")).toBe(false);
  });
});

describe("validasi", () => {
  it("periode", () => {
    expect(periodSchema.safeParse("2026-07").success).toBe(true);
    expect(periodSchema.safeParse("2026-13").success).toBe(false);
  });
  it("kata sandi", () => {
    expect(passwordSchema.safeParse("abc12345").success).toBe(true);
    expect(passwordSchema.safeParse("abcdefgh").success).toBe(false);
    expect(passwordSchema.safeParse("a1").success).toBe(false);
  });
});
