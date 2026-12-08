import Link from "next/link";
import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Empty, ErrorBanner } from "@/lib/ui";
import { FloorPlan } from "@/components/FloorPlan";
import { createFloor, deleteFloor, deleteProperty, saveLayout } from "./actions";

export default async function FloorsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; p?: string }>;
}) {
  const { e, p } = await searchParams;
  const { user, trpc } = await api(["owner", "manager"]);
  const properties = await trpc.properties.list();
  const property = properties.find((x) => x.id === p) ?? properties[0];
  if (!property)
    return (
      <>
        <h1>Denah</h1>
        <Empty>Tambahkan properti lewat menu Kamar terlebih dahulu.</Empty>
      </>
    );
  const [floors, rooms] = await Promise.all([
    trpc.floors.list({ propertyId: property.id }),
    trpc.rooms.list({ propertyId: property.id }),
  ]);
  const unplaced = rooms
    .filter((r) => r.floorId === null)
    .map((r) => ({ id: r.id, number: r.number, status: r.status, x: null, y: null }));

  return (
    <>
      <h1>Denah</h1>
      <ErrorBanner message={e} />
      <nav className="tabs" aria-label="Pilih properti">
        {properties.map((x) => (
          <Link
            key={x.id}
            href={`/floors?p=${x.id}`}
            aria-current={x.id === property.id ? "page" : undefined}
          >
            {x.name}
          </Link>
        ))}
      </nav>
      <form action={createFloor} className="card grid">
        <input type="hidden" name="propertyId" value={property.id} />
        <label>
          Nomor lantai
          <input
            name="number"
            type="number"
            min={-5}
            max={100}
            defaultValue={floors.length + 1}
            required
          />
        </label>
        <label>
          Nama lantai
          <input name="name" required maxLength={60} defaultValue={`Lantai ${floors.length + 1}`} />
        </label>
        <button type="submit">Tambah lantai</button>
      </form>
      {floors.length === 0 && <Empty>Belum ada lantai di properti ini.</Empty>}
      {floors.map((f) => (
        <section key={f.id} className="card" aria-labelledby={`floor-${f.id}`}>
          <h2 id={`floor-${f.id}`}>{f.name}</h2>
          <p className="muted">
            {f.total === 0
              ? "Belum ada kamar di denah."
              : `${f.occupied} dari ${f.total} kamar terisi (${Math.round((f.occupied / f.total) * 100)}%).`}
          </p>
          <FloorPlan
            // Muat ulang keadaan kanvas bila denah di server berubah.
            key={JSON.stringify([f.rooms, unplaced.map((r) => r.id)])}
            floorId={f.id}
            propertyId={property.id}
            rooms={[...f.rooms, ...unplaced]}
            save={saveLayout}
          />
          {f.total === 0 && (
            <form action={deleteFloor}>
              <input type="hidden" name="id" value={f.id} />
              <input type="hidden" name="propertyId" value={property.id} />
              <button type="submit" className="secondary">
                Hapus lantai
              </button>
            </form>
          )}
        </section>
      ))}
      {can(user.role, "property.manage") && rooms.length === 0 && (
        <form action={deleteProperty}>
          <input type="hidden" name="id" value={property.id} />
          <button type="submit" className="danger">
            Hapus properti {property.name}
          </button>
        </form>
      )}
    </>
  );
}
