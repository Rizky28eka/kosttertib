import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import { cancelAgreement, createAgreement, signAgreement, stopRenewal } from "./actions";

const STATUS = {
  pending: ["Menunggu tanda tangan", "warn"],
  signed: ["Ditandatangani", "ok"],
  cancelled: ["Dibatalkan", ""],
} as const;

const MONEY = [
  ["electricity", "Listrik"],
  ["water", "Air"],
  ["internet", "Internet"],
  ["deposit", "Deposit"],
] as const;

export default async function AgreementsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api(["owner", "manager", "tenant"]);
  const manage = can(user.role, "agreement.manage");
  const agreements = await trpc.agreements.list();
  const [rooms, tenants] = manage
    ? await Promise.all([trpc.rooms.list({ status: "available" }), trpc.tenants.list()])
    : [[], []];
  const renewing = can(user.role, "agreement.sign")
    ? (await trpc.contracts.list()).filter(
        (x) => x.contract.status === "active" && x.contract.autoRenew,
      )
    : [];

  return (
    <>
      <h1>Kontrak digital</h1>
      <ErrorBanner message={e} />

      {manage && (
        <form action={createAgreement} className="card grid">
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
            Penghuni (harus punya akun)
            <select name="tenantId" required>
              {tenants
                .filter((t) => t.userId)
                .map((t) => (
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
          {MONEY.map(([name, label]) => (
            <label key={name}>
              {label}
              <input name={name} type="number" min={0} defaultValue={0} />
            </label>
          ))}
          <label>
            Perpanjang otomatis
            <input name="autoRenew" type="checkbox" />
          </label>
          <label>
            Tenggang berhenti (hari)
            <input name="renewalNoticeDays" type="number" min={7} max={90} defaultValue={30} />
          </label>
          <button type="submit">Buat draf</button>
        </form>
      )}

      {renewing.map(({ contract: c, roomNumber }) => (
        <div key={c.id} className="card">
          <p>
            Kontrak kamar {roomNumber} berakhir {c.endDate}.{" "}
            {c.stopRequestedAt
              ? "Anda sudah mengajukan berhenti; kontrak tidak diperpanjang."
              : `Diperpanjang otomatis ${c.termMonths} bulan, kecuali diajukan berhenti sebelum ${c.renewalNoticeDays} hari terakhir.`}
          </p>
          {!c.stopRequestedAt && (
            <form action={stopRenewal}>
              <input type="hidden" name="contractId" value={c.id} />
              <button type="submit" className="secondary">
                Jangan perpanjang kontrak saya
              </button>
            </form>
          )}
        </div>
      ))}

      {agreements.length === 0 && <Empty>Belum ada perjanjian.</Empty>}
      {agreements.map((a) => (
        <article key={a.id} className="card">
          <h3>
            Kamar {a.roomNumber}, {a.tenantName}{" "}
            <Badge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</Badge>
          </h3>
          <p>
            {a.startDate} s.d. {a.endDate}, {rp(a.rent)} per bulan
          </p>
          <details open={a.status === "pending" && !manage}>
            <summary>Baca isi perjanjian</summary>
            <pre className="document">{a.documentText}</pre>
            <p className="muted">Sidik digital: {a.documentHash}</p>
          </details>
          {a.signedFileId && (
            <p>
              <a href={`/api/files/${a.signedFileId}`} target="_blank" rel="noreferrer">
                Unduh PDF yang ditandatangani
              </a>
            </p>
          )}
          {a.status === "pending" && manage && (
            <form action={cancelAgreement}>
              <input type="hidden" name="id" value={a.id} />
              <button type="submit" className="secondary">
                Batalkan draf
              </button>
            </form>
          )}
          {a.status === "pending" && can(user.role, "agreement.sign") && (
            <form action={signAgreement} className="grid">
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="documentHash" value={a.documentHash} />
              <label>
                Ketik nama lengkap Anda
                <input name="fullName" required autoComplete="name" />
              </label>
              <label>
                Kata sandi akun
                <input name="password" type="password" required autoComplete="current-password" />
              </label>
              <label>
                Saya sudah membaca dan menyetujui isinya
                <input type="checkbox" required />
              </label>
              <button type="submit">Tandatangani</button>
            </form>
          )}
        </article>
      ))}
    </>
  );
}
