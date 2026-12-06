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
