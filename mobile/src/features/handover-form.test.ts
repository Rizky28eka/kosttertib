import { describe, expect, it, vi } from "vitest";
import { draftItems, emptyItem, formProblem, uploadPhotos, type DraftItem } from "./handover-form";

const item = (over: Partial<DraftItem>): DraftItem => ({ ...emptyItem(), name: "Kasur", ...over });

describe("formulir serah terima", () => {
  it("draf lama dimuat kembali beserta fotonya; tanpa draf ada satu baris kosong", () => {
    expect(draftItems(undefined)).toEqual([emptyItem()]);
    expect(
      draftItems([{ name: "AC", condition: "good", note: "", photoIds: ["p1"] }])[0],
    ).toMatchObject({ photoIds: ["p1"], newPhotos: [] });
  });
  it("menolak nama kosong, nama ganda, dan barang rusak tanpa foto", () => {
    expect(formProblem([emptyItem()])).toContain("nama");
    expect(formProblem([item({}), item({ name: "kasur " })])).toContain("ganda");
    expect(formProblem([item({ condition: "damaged" })])).toContain("foto");
    expect(formProblem([item({ condition: "damaged", newPhotos: ["file://a"] })])).toBeNull();
  });
  it("percobaan ulang setelah gagal tidak mengunggah foto yang sudah masuk", async () => {
    let state = [item({ newPhotos: ["file://a", "file://b"] })];
    const upload = vi
      .fn<(uri: string) => Promise<string>>()
      .mockResolvedValueOnce("id-a")
      .mockRejectedValueOnce(new Error("sinyal hilang"));
    await expect(uploadPhotos(state, upload, (s) => (state = s))).rejects.toThrow("sinyal");
    upload.mockResolvedValue("id-b");
    const out = await uploadPhotos(state, upload, (s) => (state = s));
    expect(out[0]!.photoIds).toEqual(["id-a", "id-b"]);
    expect(upload.mock.calls.map((c) => c[0])).toEqual(["file://a", "file://b", "file://b"]);
  });
});
