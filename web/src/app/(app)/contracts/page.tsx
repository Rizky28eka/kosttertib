import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import { createContract, endContract } from "../actions";

export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const manage = can(user.role, "contract.manage");
  const contracts = await trpc.contracts.list();
  const [rooms, tenants] = manage
    ? await Promise.all([trpc.rooms.list({ status: "available" }), trpc.tenants.list()])
    : [[], []];
  return (
    <>
      <h1>{manage ? "Kontrak dan deposit" : "Kontrak saya"}</h1>
      <ErrorBanner message={e} />
      {manage && (
        <form action={createContract} className="card grid">
          <label>
            Kamar kosong
            <select name="roomId" required>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.number} ({rp(r.priceMonthly)})
                </option>
              ))}
            </select>
          </label>
          <label>
            Penghuni
            <select name="tenantId" required>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mulai
            <input name="startDate" type="date" required />
          </label>
          <label>
            Berakhir
            <input name="endDate" type="date" required />
          </label>
          <label>
            Jatuh tempo tgl (1-28)
            <input name="dueDay" type="number" min={1} max={28} defaultValue={5} />
          </label>
          <label>
            Sewa (kosong = harga kamar)
            <input name="rent" type="number" min={0} />
          </label>
          <label>
            Listrik
            <input name="electricity" type="number" min={0} defaultValue={0} />
          </label>
          <label>
            Air
            <input name="water" type="number" min={0} defaultValue={0} />
          </label>
          <label>
            Internet
            <input name="internet" type="number" min={0} defaultValue={0} />
          </label>
          <label>
            Deposit
            <input name="deposit" type="number" min={0} defaultValue={0} />
          </label>
          <button type="submit">Buat kontrak</button>
        </form>
      )}
      {contracts.length === 0 ? (
        <Empty>Belum ada kontrak.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kamar</th>
                <th>Penghuni</th>
                <th>Periode</th>
                <th>Sewa</th>
                <th>Deposit</th>
                <th>Status</th>
                {manage && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {contracts.map(({ contract: c, roomNumber, tenantName }) => (
                <tr key={c.id}>
                  <td>{roomNumber}</td>
                  <td>{tenantName}</td>
                  <td>
                    {c.startDate} s.d. {c.endDate}
                  </td>
                  <td>{rp(c.rent)}</td>
                  <td>
                    {rp(c.deposit)}{" "}
                    <Badge tone={c.depositStatus === "held" ? "warn" : ""}>
                      {
                        { held: "ditahan", returned: "dikembalikan", forfeited: "hangus" }[
                          c.depositStatus
                        ]
                      }
                    </Badge>
                    {c.depositDeducted > 0 && <div>Dipotong {rp(c.depositDeducted)}</div>}
                  </td>
                  <td>
                    <Badge tone={c.status === "active" ? "ok" : ""}>
                      {c.status === "active" ? "Aktif" : "Berakhir"}
                    </Badge>
                  </td>
                  {manage && (
                    <td>
                      {c.status === "active" && (
                        <form action={endContract} className="row-actions">
                          <input type="hidden" name="id" value={c.id} />
                          <select name="depositOutcome" aria-label="Nasib deposit">
                            <option value="returned">Deposit dikembalikan</option>
                            <option value="forfeited">Deposit hangus</option>
                          </select>
                          <button className="danger" type="submit">
                            Akhiri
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
