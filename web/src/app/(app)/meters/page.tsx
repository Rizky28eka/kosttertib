import { currentPeriod } from "@/server/services/invoicing";
import { api } from "@/lib/session";
import { Empty, ErrorBanner } from "@/lib/ui";
import { recordMeter } from "../finance-actions";

const KIND = { electricity: "Listrik (kWh)", water: "Air (m³)" } as const;

export default async function MetersPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { trpc } = await api(["owner", "manager"]);
  const [rooms, readings] = await Promise.all([trpc.rooms.list(), trpc.meters.list()]);
  const roomNo = new Map(rooms.map((r) => [r.id, r.number]));
  return (
    <>
      <h1>Meter listrik dan air</h1>
      <ErrorBanner message={e} />
      {rooms.length === 0 ? (
        <Empty>Tambahkan kamar terlebih dahulu.</Empty>
      ) : (
        <form action={recordMeter} className="card grid">
          <p className="muted">
            Catat angka meter kumulatif. Tagihan bulan berikutnya memakai selisih dengan bacaan
            bulan sebelumnya dikali tarif.
          </p>
          <label>
            Kamar
            <select name="roomId" required>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.number}
                </option>
              ))}
            </select>
          </label>
          <label>
            Jenis
            <select name="kind">
              <option value="electricity">Listrik (kWh)</option>
              <option value="water">Air (m³)</option>
            </select>
          </label>
          <label>
            Periode
            <input name="period" type="month" defaultValue={currentPeriod()} required />
          </label>
          <label>
            Angka meter
            <input name="reading" type="number" min={0} required />
          </label>
          <button type="submit">Simpan bacaan</button>
        </form>
      )}
      {readings.length === 0 ? (
        <Empty>Belum ada bacaan meter.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Periode</th>
                <th>Kamar</th>
                <th>Jenis</th>
                <th>Angka</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((m) => (
                <tr key={m.id}>
                  <td>{m.period}</td>
                  <td>{roomNo.get(m.roomId) ?? "-"}</td>
                  <td>{KIND[m.kind]}</td>
                  <td>{m.reading}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
