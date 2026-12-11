// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FacebookComingSoon, GoogleNotConfigured } from "./SocialButtons";

afterEach(cleanup);

describe("tombol penyedia yang belum aktif (T2d.13)", () => {
  it("Facebook: pesan v2 baru muncul setelah diklik, dan tidak ada formulir yang terkirim", () => {
    render(<FacebookComingSoon />);
    expect(screen.queryByRole("status")).toBeNull();
    const btn = screen.getByRole("button", { name: /Facebook/ });
    expect(btn.getAttribute("type")).toBe("button");
    fireEvent.click(btn);
    expect(screen.getByRole("status").textContent).toMatch(/versi 2/);
  });

  it("Google tanpa ID klien: tampil, dan menjelaskan bahwa belum diaktifkan", () => {
    render(<GoogleNotConfigured />);
    fireEvent.click(screen.getByRole("button", { name: /Google/ }));
    expect(screen.getByRole("status").textContent).toMatch(/ID klien Google belum diisi/);
  });
});
