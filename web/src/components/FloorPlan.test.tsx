// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FloorPlan } from "./FloorPlan";

afterEach(cleanup);

const rooms = [
  { id: "a", number: "101", status: "occupied" as const, x: 0, y: 0 },
  { id: "b", number: "102", status: "available" as const, x: null, y: null },
];

function setup() {
  const save = vi.fn();
  render(<FloorPlan floorId="f1" propertyId="p1" rooms={rooms} save={save} />);
  const layout = () =>
    JSON.parse((document.querySelector('input[name="layout"]') as HTMLInputElement).value);
  return { layout };
}
const click = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("kanvas denah (T2b.1)", () => {
  it("menampilkan status kamar pada selnya", () => {
    setup();
    expect(screen.getByRole("button", { name: /Kamar 101, Terisi, kolom 1 baris 1/ })).toBeTruthy();
  });

  it("pilih kamar dari daftar lalu taruh di sel kosong", () => {
    const { layout } = setup();
    click(/^Pilih kamar 102/);
    click(/Sel kosong kolom 3 baris 2/);
    expect(layout()).toEqual([
      { roomId: "a", x: 0, y: 0 },
      { roomId: "b", x: 2, y: 1 },
    ]);
  });

  it("memindahkan dan mengeluarkan kamar", () => {
    const { layout } = setup();
    click(/Kamar 101, Terisi/);
    click(/Sel kosong kolom 2 baris 1/);
    expect(layout()).toEqual([{ roomId: "a", x: 1, y: 0 }]);
    click(/Kamar 101, Terisi/);
    click(/Keluarkan dari denah/);
    expect(layout()).toEqual([]);
  });

  it("klik sel kosong tanpa memilih kamar tidak mengubah apa pun", () => {
    const { layout } = setup();
    click(/Sel kosong kolom 4 baris 4/);
    expect(layout()).toEqual([{ roomId: "a", x: 0, y: 0 }]);
  });
});
