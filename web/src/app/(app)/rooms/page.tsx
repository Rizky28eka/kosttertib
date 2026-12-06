import { can, ROOM_STATUS_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import { createProperty, createRoom, setRoomStatus } from "../actions";

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const [rooms, properties] = await Promise.all([trpc.rooms.list(), trpc.properties.list()]);
  const manage = can(user.role, "room.manage");
  return (
    <>
      <h1>Kamar</h1>
      <ErrorBanner message={e} />
      {can(user.role, "property.manage") && (
        <form action={createProperty} className="card grid">
          <label>
            Nama kos
            <input name="name" required minLength={2} />
          </label>
          <label>
            Alamat
            <input name="address" />
          </label>
          <button type="submit">Tambah properti</button>
        </form>
      )}
      {manage && properties.length > 0 && (
        <form action={createRoom} className="card grid">
          <label>
            Properti
            <select name="propertyId" required>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nomor
            <input name="number" required />
          </label>
          <label>
            Tipe
            <input name="type" defaultValue="Standar" />
          </label>
          <label>
            Harga/bulan (Rp)
            <input name="priceMonthly" type="number" min={0} required />
          </label>
          <label>
            Fasilitas (pisah koma)
            <input name="facilities" placeholder="Kasur, Lemari" />
          </label>
          <button type="submit">Tambah kamar</button>
        </form>
      )}
      {rooms.length === 0 ? (
        <Empty>{user.role === "prospect" ? "Belum ada kamar kosong." : "Belum ada kamar."}</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Tipe</th>
                <th>Harga</th>
                <th>Fasilitas</th>
                <th>Status</th>
                {manage && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.id}>
                  <td>{r.number}</td>
                  <td>{r.type}</td>
                  <td>{rp(r.priceMonthly)}</td>
                  <td>{r.facilities.join(", ") || "-"}</td>
                  <td>
                    <Badge
                      tone={
                        r.status === "available" ? "ok" : r.status === "maintenance" ? "warn" : ""
                      }
                    >
                      {ROOM_STATUS_LABEL[r.status]}
                    </Badge>
                  </td>
                  {manage && (
                    <td>
                      {r.status !== "occupied" && (
                        <form action={setRoomStatus}>
                          <input type="hidden" name="id" value={r.id} />
                          <input
                            type="hidden"
                            name="status"
                            value={r.status === "available" ? "maintenance" : "available"}
                          />
                          <button className="secondary" type="submit">
                            {r.status === "available" ? "Tandai perbaikan" : "Tandai kosong"}
                          </button>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
