import { describe, expect, it } from "vitest";
import { callerFor, db, makeWorld, uid } from "../test/helpers";
import { saveUpload } from "./services/files";
import { getListing, getPublicPhoto } from "./services/listing";
import { createRateLimiter } from "./lib-rate-limit";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

async function setup() {
  const w = await makeWorld(); // 101 dan 102 terisi, 103 kosong
  const mgr = callerFor(w.manager);
  const slug = `melati-${uid()}`;
  const publish = (published = true) =>
    mgr.listing.save({
      propertyId: w.property.id,
      slug,
      published,
      contactPhone: "0812-0000-0000",
    });
  return { w, mgr, slug, publish };
}

describe("halaman publik kamar kosong (T2c.3)", () => {
  it("hanya kamar kosong, tanpa data penghuni atau keuangan", async () => {
    const { slug, publish } = await setup();
    await publish();
    const listing = (await getListing(db, slug))!;
    expect(listing.rooms.map((r) => r.number)).toEqual(["103"]);
    expect(listing).toMatchObject({ contactPhone: "0812-0000-0000" });
    const raw = JSON.stringify(listing);
    expect(raw).not.toMatch(/Penghuni|Satu|Dua|deposit|orgId|userId|contract/i);
    expect(Object.keys(listing.rooms[0]!).sort()).toEqual(
      ["facilities", "hasPhoto", "id", "number", "priceMonthly", "type"].sort(),
    );
  });

  it("belum atau tidak lagi diterbitkan: tidak ada", async () => {
    const { slug, publish } = await setup();
    expect(await getListing(db, slug)).toBeNull();
    await publish();
    expect(await getListing(db, slug)).not.toBeNull();
    await publish(false);
    expect(await getListing(db, slug)).toBeNull();
  });

  it("kamar yang dipesan atau punya draf kontrak tidak ditawarkan", async () => {
    const { w, slug, publish } = await setup();
    await publish();
    await callerFor(w.prospect).bookings.create({ roomId: w.room3.id });
    expect((await getListing(db, slug))!.rooms).toEqual([]);
  });

  it("foto hanya terbuka untuk publik selama kamarnya ditawarkan", async () => {
    const { w, mgr, publish } = await setup();
    const photo = (await saveUpload(db, w.manager, PNG)).id;
    await mgr.listing.setRoomPhoto({ roomId: w.room3.id, fileId: photo });
    await mgr.listing.setRoomPhoto({
      roomId: w.room1.id,
      fileId: (await saveUpload(db, w.manager, PNG)).id,
    });
    expect(await getPublicPhoto(db, w.room3.id)).toBeNull();
    await publish();
    expect(await getPublicPhoto(db, w.room3.id)).toMatchObject({ mime: "image/png" });
    expect(await getPublicPhoto(db, w.room1.id)).toBeNull(); // terisi
    await publish(false);
    expect(await getPublicPhoto(db, w.room3.id)).toBeNull();
  });

  it("alamat unik, format dijaga, dan hanya staf pengelola yang mengatur", async () => {
    const { w, mgr, slug, publish } = await setup();
    await publish();
    const b = await makeWorld();
    await expect(
      callerFor(b.manager).listing.save({ propertyId: b.property.id, slug, published: true }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      mgr.listing.save({ propertyId: w.property.id, slug: "Ada Spasi!", published: true }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      callerFor(b.manager).listing.save({
        propertyId: w.property.id,
        slug: `x-${uid()}`,
        published: true,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(callerFor(w.tenantUser).listing.settings()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("foto harus berkas gambar milik pengunggah", async () => {
    const { w, mgr } = await setup();
    const stranger = (await saveUpload(db, w.tenant2User, PNG)).id;
    await expect(
      mgr.listing.setRoomPhoto({ roomId: w.room3.id, fileId: stranger }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const pdf = (await saveUpload(db, w.manager, new TextEncoder().encode("%PDF-1.4 uji"))).id;
    await expect(
      mgr.listing.setRoomPhoto({ roomId: w.room3.id, fileId: pdf }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("pembatas laju per kunci pulih setelah jendela berlalu", () => {
    let now = 0;
    const allow = createRateLimiter({ limit: 2, windowMs: 1000, clock: () => now });
    expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([true, true, false, true]);
    now = 1001;
    expect(allow("a")).toBe(true);
  });
});
