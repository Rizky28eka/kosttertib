import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../theme/ThemeProvider";
import { HomeView, type HomeProps } from "./HomeView";

const base: HomeProps = {
  name: "Andi Fiktif",
  role: "tenant",
  onOpenFeature: vi.fn(),
  hour: 9,
  summary: { count: 2, total: 1_950_000, nextDue: "2026-02-05" },
  announcements: [{ id: "a1", title: "Jam malam", body: "Pagar dikunci 23.00." }],
  tickets: [{ id: "t1", title: "Keran bocor", status: "in_progress" }],
  onOpenInvoices: vi.fn(),
  onOpenTickets: vi.fn(),
  onOpenAccount: vi.fn(),
  unread: 0,
  onOpenNotifications: vi.fn(),
  refreshing: false,
  onRefresh: vi.fn(),
  topInset: 0,
};

function render(props: Partial<HomeProps> = {}) {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ThemeProvider>
        <HomeView {...base} {...props} />
      </ThemeProvider>,
    );
  });
  // Hanya isi teks yang tampil; properti elemen (mis. refreshControl) tidak diserialkan.
  const text = () =>
    r.root
      .findAll((n) => String(n.type) === "Text")
      .map((n) => ([] as unknown[]).concat(n.props.children).join(""))
      .join(" | ");
  const press = (label: string) =>
    act(() =>
      r.root
        .findAll((n) => String(n.type) === "Pressable" && n.props.accessibilityLabel === label)[0]!
        .props.onPress(),
    );
  return { text, press };
}

describe("beranda", () => {
  it("menampilkan sapaan, total tagihan, jatuh tempo, pengumuman, dan keluhan", () => {
    const { text } = render();
    for (const part of [
      "Selamat pagi",
      "Andi Fiktif",
      "Rp1.950.000",
      "5 Februari 2026",
      "Jam malam",
      "Keran bocor",
      "Dikerjakan",
    ])
      expect(text()).toContain(part);
  });

  it("tanpa tunggakan menyatakan lunas, tanpa angka", () => {
    const { text } = render({ summary: { count: 0, total: 0, nextDue: null } });
    expect(text()).toContain("Semua tagihan lunas");
    expect(text()).not.toContain("Rp");
  });

  it("pintasan membuka tujuannya", () => {
    const onOpenInvoices = vi.fn();
    const onOpenTickets = vi.fn();
    const { press } = render({ onOpenInvoices, onOpenTickets });
    press("Lihat tagihan");
    press("Lapor keluhan");
    expect(onOpenInvoices).toHaveBeenCalledOnce();
    expect(onOpenTickets).toHaveBeenCalledOnce();
  });

  it("calon penghuni tidak melihat tagihan atau keluhan, hanya layanannya", () => {
    const onOpenFeature = vi.fn();
    const { text, press } = render({ role: "prospect", onOpenFeature });
    expect(text()).toContain("Pemesanan kamar");
    expect(text()).not.toMatch(/Rp|Keluhan terbaru|Serah terima/);
    press("Pemesanan kamar");
    expect(onOpenFeature).toHaveBeenCalledWith("pemesanan");
  });
});
