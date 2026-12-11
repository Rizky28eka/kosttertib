// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { FacebookComingSoon, GoogleNotConfigured } from "./SocialButtons";

vi.mock("sonner", () => ({ toast: { info: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("tombol penyedia yang belum aktif (T2d.13)", () => {
  it("Facebook: toast v2 muncul hanya setelah diklik, dan tidak ada formulir yang terkirim", () => {
    render(<FacebookComingSoon />);
    expect(toast.info).not.toHaveBeenCalled();
    const btn = screen.getByRole("button", { name: /Facebook/ });
    expect(btn.getAttribute("type")).toBe("button");
    fireEvent.click(btn);
    expect(toast.info).toHaveBeenCalledWith(expect.stringMatching(/versi 2/), expect.anything());
  });

  it("Google tanpa ID klien: toast menjelaskan bahwa belum diaktifkan", () => {
    render(<GoogleNotConfigured />);
    fireEvent.click(screen.getByRole("button", { name: /Google/ }));
    expect(toast.info).toHaveBeenCalledWith(
      expect.stringMatching(/ID klien Google belum diisi/),
      expect.anything(),
    );
  });
});
