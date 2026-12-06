import { describe, expect, it } from "vitest";
import { db, makeWorld } from "../test/helpers";
import { MAX_UPLOAD_BYTES, readUpload, saveUpload } from "./services/files";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

describe("unggah berkas", () => {
  it("menerima gambar sah, menolak isi bukan gambar/PDF, kosong, dan terlalu besar", async () => {
    const w = await makeWorld();
    const f = await saveUpload(db, w.tenantUser, PNG);
    expect(f.mime).toBe("image/png");
    await expect(
      saveUpload(db, w.tenantUser, new TextEncoder().encode("<script>alert(1)</script>")),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(saveUpload(db, w.tenantUser, new Uint8Array(0))).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(PNG);
    await expect(saveUpload(db, w.tenantUser, big)).rejects.toMatchObject({
      code: "PAYLOAD_TOO_LARGE",
    });
  });
  it("pembacaan: pengunggah dan staf organisasi boleh; penghuni lain dan org lain tidak", async () => {
    const w = await makeWorld();
    const other = await makeWorld();
    const f = await saveUpload(db, w.tenantUser, PNG);
    expect((await readUpload(db, w.tenantUser, f.id)).mime).toBe("image/png");
    expect((await readUpload(db, w.manager, f.id)).bytes.length).toBe(PNG.length);
    await expect(readUpload(db, w.tenant2User, f.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(readUpload(db, other.manager, f.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
