import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const ok = { DATABASE_URL: "postgres://localhost/x", AUTH_SECRET: "a".repeat(32) };

describe("validasi konfigurasi (T0.3)", () => {
  it("menerima konfigurasi lengkap", () => {
    expect(parseEnv(ok).UPLOAD_DIR).toBe("uploads");
  });
  it("menolak bila DATABASE_URL hilang, dengan pesan jelas", () => {
    expect(() => parseEnv({ AUTH_SECRET: ok.AUTH_SECRET })).toThrow(/DATABASE_URL wajib diisi/);
  });
  it("menolak AUTH_SECRET yang terlalu pendek atau kosong", () => {
    expect(() => parseEnv({ ...ok, AUTH_SECRET: "pendek" })).toThrow(/AUTH_SECRET/);
    expect(() => parseEnv({ DATABASE_URL: ok.DATABASE_URL })).toThrow(/AUTH_SECRET/);
  });
});

describe("konfigurasi produksi", () => {
  it("variabel yang dikosongkan memakai nilai bawaan", () => {
    const e = parseEnv({ ...ok, UPLOAD_DIR: "", MIDTRANS_BASE_URL: "", WHATSAPP_ENABLED: "" });
    expect(e.UPLOAD_DIR).toBe("uploads");
    expect(e.MIDTRANS_BASE_URL).toBe("https://api.sandbox.midtrans.com");
    expect(e.WHATSAPP_ENABLED).toBe(false);
  });
});
