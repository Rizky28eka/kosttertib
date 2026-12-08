import { describe, expect, it } from "vitest";
import { routeFor } from "./notifications";

describe("tujuan notifikasi", () => {
  it("memetakan menurut peran", () => {
    expect(routeFor("/payments", "tenant")).toBe("/(tabs)/tagihan");
    expect(routeFor("/payments", "manager")).toBe("/fitur/pembayaran");
    expect(routeFor("/tickets", "technician")).toBe("/(tabs)/tiket");
  });
  it("tautan asing atau tak berhak tidak dibuka", () => {
    expect(routeFor("https://contoh.invalid", "tenant")).toBeNull();
    expect(routeFor("/announcements", "tenant")).toBeNull();
    expect(routeFor("/handovers", "technician")).toBeNull();
  });
});
