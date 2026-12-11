// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { HandoverForm } from "./HandoverForm";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const items = () =>
  JSON.parse((document.querySelector('input[name="items"]') as HTMLInputElement).value);
const upload = (file: File) =>
  fireEvent.change(screen.getByLabelText("Foto barang 1"), { target: { files: [file] } });
const png = new File([new Uint8Array([1])], "a.png", { type: "image/png" });

function setup(type: "checkin" | "checkout" = "checkin") {
  render(
    <HandoverForm
      contractId="c1"
      type={type}
      deposit={500_000}
      initial={[{ name: "Kasur", condition: "good", note: "", photoIds: [] }]}
      initialDeduction={0}
      save={vi.fn()}
    />,
  );
}

describe("formulir serah terima (T2b.6)", () => {
  it("menambah dan menghapus barang", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Tambah barang" }));
    fireEvent.change(screen.getByLabelText("Nama barang 2"), { target: { value: "Lemari" } });
    fireEvent.change(screen.getByLabelText("Kondisi barang 2"), { target: { value: "missing" } });
    expect(items().map((i: { name: string }) => i.name)).toEqual(["Kasur", "Lemari"]);
    expect(items()[1].condition).toBe("missing");
    fireEvent.click(screen.getByRole("button", { name: "Hapus barang 1" }));
    expect(items().map((i: { name: string }) => i.name)).toEqual(["Lemari"]);
  });

  it("foto diunggah lalu dilampirkan ke barangnya", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "f1" }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    upload(png);
    await waitFor(() => expect(items()[0].photoIds).toEqual(["f1"]));
    expect(fetchMock).toHaveBeenCalledWith("/api/upload", { method: "POST", body: png });
  });

  it("gagal unggah menampilkan pesan dan tidak melampirkan apa pun", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "Berkas maksimal 5 MB" }, { status: 413 })),
    );
    setup();
    upload(png);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("maksimal 5 MB")),
    );
    expect(items()[0].photoIds).toEqual([]);
  });

  it("potongan deposit hanya ada pada serah terima keluar", () => {
    setup("checkin");
    expect(screen.queryByLabelText(/Potongan deposit/)).toBeNull();
    cleanup();
    setup("checkout");
    expect(screen.getByLabelText(/Potongan deposit/)).toBeTruthy();
  });
});
