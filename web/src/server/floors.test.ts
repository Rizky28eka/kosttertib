import { describe, expect, it } from "vitest";
import { callerFor, countAudit, makeWorld } from "../test/helpers";

async function setup() {
  const w = await makeWorld();
  const owner = callerFor(w.owner);
  const mgr = callerFor(w.manager);
  const floor = await mgr.floors.create({ propertyId: w.property.id, number: 1, name: "Lantai 1" });
  return { w, owner, mgr, floor };
}

describe("lantai dan denah kamar (T2b.1)", () => {
  it("nomor lantai unik per properti", async () => {
    const { w, mgr } = await setup();
    await expect(
      mgr.floors.create({ propertyId: w.property.id, number: 1, name: "Ganda" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("menyimpan denah, memindah dan menukar posisi, lalu melaporkan okupansi", async () => {
    const { w, mgr, floor } = await setup();
    const place = (a: number, b: number) =>
      mgr.floors.saveLayout({
        floorId: floor.id,
        rooms: [
          { roomId: w.room1.id, x: a, y: 0 },
          { roomId: w.room3.id, x: b, y: 0 },
        ],
      });
    await place(0, 1);
    await place(1, 0); // tukar posisi tidak boleh bentrok dengan posisi lama
    const [f] = await mgr.floors.list({ propertyId: w.property.id });
    expect(f).toMatchObject({ total: 2, occupied: 1 });
    expect(f!.rooms.map((r) => [r.number, r.x, r.y])).toEqual([
      ["103", 0, 0],
      ["101", 1, 0],
    ]);
    expect(await countAudit(w.orgId, "floor.layout")).toBe(2);
  });

  it("kamar yang tidak disertakan dikeluarkan dari denah", async () => {
    const { w, mgr, floor } = await setup();
    await mgr.floors.saveLayout({ floorId: floor.id, rooms: [{ roomId: w.room1.id, x: 0, y: 0 }] });
    await mgr.floors.saveLayout({ floorId: floor.id, rooms: [] });
    const [f] = await mgr.floors.list({ propertyId: w.property.id });
    expect(f!.rooms).toEqual([]);
  });

  it("dua kamar di sel yang sama atau kamar ganda ditolak tanpa mengubah denah", async () => {
    const { w, mgr, floor } = await setup();
    await mgr.floors.saveLayout({ floorId: floor.id, rooms: [{ roomId: w.room1.id, x: 2, y: 2 }] });
    await expect(
      mgr.floors.saveLayout({
        floorId: floor.id,
        rooms: [
          { roomId: w.room2.id, x: 0, y: 0 },
          { roomId: w.room3.id, x: 0, y: 0 },
        ],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      mgr.floors.saveLayout({
        floorId: floor.id,
        rooms: [
          { roomId: w.room2.id, x: 0, y: 0 },
          { roomId: w.room2.id, x: 1, y: 0 },
        ],
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const [f] = await mgr.floors.list({ propertyId: w.property.id });
    expect(f!.rooms.map((r) => r.number)).toEqual(["101"]);
  });

  it("kamar dari properti lain atau organisasi lain ditolak", async () => {
    const { w, owner, mgr, floor } = await setup();
    const other = await owner.properties.create({ name: "Kos Kenanga" });
    const foreignProperty = await mgr.rooms.create({
      propertyId: other.id,
      number: "1",
      priceMonthly: 1,
    });
    const b = await makeWorld();
    for (const roomId of [foreignProperty!.id, b.room1.id])
      await expect(
        mgr.floors.saveLayout({ floorId: floor.id, rooms: [{ roomId, x: 0, y: 0 }] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      callerFor(b.manager).floors.saveLayout({ floorId: floor.id, rooms: [] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(callerFor(b.manager).floors.list({ propertyId: w.property.id })).resolves.toEqual(
      [],
    );
    await expect(callerFor(b.owner).floors.delete({ id: floor.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("lantai berisi kamar dan properti berkamar tidak dapat dihapus", async () => {
    const { w, owner, mgr, floor } = await setup();
    await mgr.floors.saveLayout({ floorId: floor.id, rooms: [{ roomId: w.room1.id, x: 0, y: 0 }] });
    await expect(mgr.floors.delete({ id: floor.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(owner.properties.delete({ id: w.property.id })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await mgr.floors.saveLayout({ floorId: floor.id, rooms: [] });
    await mgr.floors.delete({ id: floor.id });

    const empty = await owner.properties.create({ name: "Kos Kosong" });
    await mgr.floors.create({ propertyId: empty.id, number: 1, name: "Dasar" });
    await owner.properties.delete({ id: empty.id });
    expect((await owner.properties.list()).map((p) => p.id)).not.toContain(empty.id);
    expect(await countAudit(w.orgId, "property.delete")).toBe(1);
  });

  it("teknisi, penghuni, dan calon penghuni ditolak; pengelola tidak menghapus properti", async () => {
    const { w, mgr, floor } = await setup();
    for (const u of [w.technician, w.tenantUser, w.prospect]) {
      const c = callerFor(u);
      await expect(c.floors.list({ propertyId: w.property.id })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(c.floors.saveLayout({ floorId: floor.id, rooms: [] })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
    await expect(mgr.properties.delete({ id: w.property.id })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
