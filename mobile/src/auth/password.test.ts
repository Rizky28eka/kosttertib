import { describe, expect, it } from "vitest";
import { isValidEmail, isValidPassword, loginErrorKind, passwordStrength } from "./password";

describe("kata sandi dan galat masuk (T3.1b)", () => {
  it("kekuatan naik sesuai panjang dan ragam karakter", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("abc1")).toBe(1);
    expect(passwordStrength("abcdefgh")).toBe(1);
    expect(passwordStrength("abcdefg1")).toBe(2);
    expect(passwordStrength("Abcdefghij1!")).toBe(3);
  });
  it("validasi sama dengan aturan server", () => {
    expect(isValidPassword("abcdefg1")).toBe(true);
    expect(isValidPassword("abcdefgh")).toBe(false);
    expect(isValidPassword("12345678")).toBe(false);
    expect(isValidEmail("a@b.id")).toBe(true);
    expect(isValidEmail("a@b")).toBe(false);
  });
  it("kredensial salah, akun tidak ada, dan akun dinonaktifkan semuanya jadi satu jenis galat", () => {
    for (const msg of [
      "Email atau kata sandi salah",
      "Akun tidak ditemukan",
      "Pengguna nonaktif",
    ]) {
      expect(loginErrorKind(new Error(msg))).toBe("credentials");
    }
    expect(loginErrorKind(new Error("Network request failed"))).toBe("network");
    expect(loginErrorKind({ message: "x", data: { code: "TOO_MANY_REQUESTS" } })).toBe("rate");
  });
});
