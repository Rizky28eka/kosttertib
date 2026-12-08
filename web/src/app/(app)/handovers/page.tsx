import Link from "next/link";
import { can, HANDOVER_CONDITION_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import { HandoverForm } from "@/components/HandoverForm";
import { confirmHandover, overrideHandover, saveHandover } from "./actions";

const TYPE = { checkin: "Masuk", checkout: "Keluar" } as const;

export default async function HandoversPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; c?: string; t?: string }>;
}) {
  const { e, c, t } = await searchParams;
  const { user, trpc } = await api(["owner", "manager", "tenant"]);
  const manage = can(user.role, "handover.manage");
  const handovers = await trpc.handovers.list();
  const contracts = manage
    ? (await trpc.contracts.list()).filter((x) => x.contract.status === "active")
    : [];
  const picked = contracts.find((x) => x.contract.id === c);
  const type = t === "checkout" ? "checkout" : "checkin";
  const existing = handovers.find((h) => h.contractId === c && h.type === type);
  const checkin = handovers.find((h) => h.contractId === c && h.type === "checkin");

  return (
    <>
      <h1>Serah terima kamar</h1>
      <ErrorBanner message={e} />
      {manage && (
        <section className="card">
          <h2>Isi serah terima</h2>
          {contracts.length === 0 ? (
            <Empty>Belum ada kontrak aktif.</Empty>
          ) : (
            <ul>
              {contracts.map((x) => (
                <li key={x.contract.id}>
                  Kamar {x.roomNumber}, {x.tenantName}:{" "}
                  <Link href={`/handovers?c=${x.contract.id}&t=checkin`}>masuk</Link>{" "}
                  <Link href={`/handovers?c=${x.contract.id}&t=checkout`}>keluar</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {picked && (
        <section aria-labelledby="form-title">
          <h2 id="form-title">
            Serah terima {TYPE[type].toLowerCase()}, kamar {picked.roomNumber}
          </h2>
          {existing?.confirmedAt || existing?.overriddenAt ? (
            <Empty>Sudah diputuskan dan tidak bisa diubah.</Empty>
          ) : (
            <HandoverForm
              key={`${picked.contract.id}-${type}`}
              contractId={picked.contract.id}
              type={type}
              deposit={picked.contract.deposit}
              // Serah terima keluar berangkat dari daftar saat masuk agar bisa dibandingkan.
              initial={existing?.items ?? (type === "checkout" ? (checkin?.items ?? []) : [])}
              initialDeduction={existing?.deductionAmount ?? 0}
              save={saveHandover}
            />
          )}
        </section>
      )}
      <h2>Catatan serah terima</h2>
      {handovers.length === 0 && <Empty>Belum ada serah terima.</Empty>}
      {handovers.map((h) => (
        <article key={h.id} className="card">
          <h3>
            {TYPE[h.type]}, kamar {h.roomNumber} ({h.tenantName}){" "}
            <Badge tone={h.confirmedAt ? "ok" : "warn"}>
              {h.confirmedAt
                ? "Disetujui"
                : h.overriddenAt
                  ? "Diberlakukan pemilik"
                  : "Menunggu persetujuan penghuni"}
            </Badge>
          </h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Barang</th>
                  <th>Kondisi</th>
                  <th>Catatan</th>
                  <th>Foto</th>
                </tr>
              </thead>
              <tbody>
                {h.items.map((i) => (
                  <tr key={i.name}>
                    <td>{i.name}</td>
                    <td>{HANDOVER_CONDITION_LABEL[i.condition]}</td>
                    <td>{i.note || "-"}</td>
                    <td>
                      {i.photoIds.length === 0
                        ? "-"
                        : i.photoIds.map((id, n) => (
                            <a key={id} href={`/api/files/${id}`} target="_blank" rel="noreferrer">
                              Foto {n + 1}{" "}
                            </a>
                          ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {h.type === "checkout" && <p>Potongan deposit: {rp(h.deductionAmount)}</p>}
          {h.overrideReason && <p>Alasan pemilik: {h.overrideReason}</p>}
          {!h.confirmedAt &&
            !h.overriddenAt &&
            h.deductionAmount > 0 &&
            can(user.role, "handover.override") && (
              <form action={overrideHandover} className="grid">
                <input type="hidden" name="id" value={h.id} />
                <label>
                  Alasan memberlakukan tanpa persetujuan penghuni
                  <input name="reason" required minLength={10} maxLength={500} />
                </label>
                <button type="submit" className="danger">
                  Berlakukan potongan
                </button>
              </form>
            )}
          {!h.confirmedAt && !h.overriddenAt && can(user.role, "handover.confirm") && (
            <form action={confirmHandover}>
              <input type="hidden" name="id" value={h.id} />
              <p className="muted">
                Periksa daftar di atas. Setelah disetujui, isinya tidak bisa diubah.
              </p>
              <button type="submit">Saya setuju dengan daftar ini</button>
            </form>
          )}
        </article>
      ))}
    </>
  );
}
