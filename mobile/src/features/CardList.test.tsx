import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../theme/ThemeProvider";
import { CardList } from "./CardList";
import type { CardModel } from "./cards";

// Komponen foto memanggil klien API (modul native); di sini cukup dipastikan ia menerima fotonya.
vi.mock("../ui/ServerPhotos", () => ({
  ServerPhotos: ({ photos }: { photos: { label: string }[] }) =>
    React.createElement("Text", null, photos.map((p) => p.label).join(", ")),
}));

function render(card: CardModel, onDone = vi.fn()) {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ThemeProvider>
        <CardList cards={[card]} onDone={onDone} errorOf={(e) => (e as Error).message} />
      </ThemeProvider>,
    );
  });
  const find = (type: string, label: string) =>
    r.root.findAll((n) => String(n.type) === type && n.props.accessibilityLabel === label)[0]!;
  const press = (label: string) =>
    act(async () => void (await find("Pressable", label).props.onPress()));
  const type = (label: string, v: string) =>
    act(() => find("TextInput", label).props.onChangeText(v));
  const text = () =>
    r.root
      .findAll((n) => String(n.type) === "Text")
      .map((n) => ([] as unknown[]).concat(n.props.children).join(""))
      .join(" | ");
  return { press, type, text, onDone };
}

const card = (over: Partial<CardModel["actions"][number]> = {}): CardModel => ({
  id: "c1",
  title: "Kartu",
  lines: ["baris"],
  actions: [{ label: "Kirim", run: vi.fn(async () => {}), ...over }],
});

describe("daftar kartu", () => {
  it("kartu berfoto menampilkan fotonya", () => {
    const s = render({ ...card(), photos: [{ id: "p1", label: "Foto 1 Kasur" }] });
    expect(s.text()).toContain("Foto 1 Kasur");
  });
  it("tindakan berkonfirmasi baru jalan pada ketukan kedua", async () => {
    const run = vi.fn(async () => {});
    const s = render(card({ run, confirm: "Yakin?" }));
    await s.press("Kirim");
    expect(run).not.toHaveBeenCalled();
    expect(s.text()).toContain("Yakin?");
    await s.press("Ya, lanjutkan");
    expect(run).toHaveBeenCalledOnce();
    expect(s.onDone).toHaveBeenCalledOnce();
  });
  it("isian diteruskan ke tindakan", async () => {
    const run = vi.fn(async () => {});
    const s = render(card({ run, fields: [{ key: "reason", label: "Alasan" }] }));
    await s.press("Kirim");
    s.type("Alasan", "karena rusak");
    await s.press("Ya, lanjutkan");
    expect(run).toHaveBeenCalledWith({ reason: "karena rusak" });
  });
  it("galat server ditampilkan dan data tidak dimuat ulang", async () => {
    const s = render(
      card({
        run: async () => {
          throw new Error("Kata sandi salah");
        },
      }),
    );
    await s.press("Kirim");
    expect(s.text()).toContain("Kata sandi salah");
    expect(s.onDone).not.toHaveBeenCalled();
  });
});
