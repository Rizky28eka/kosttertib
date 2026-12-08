import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner, rp } from "@/lib/ui";
import {
  cancelBooking,
  confirmDp,
  convertBooking,
  createBooking,
  joinWaitlist,
  leaveWaitlist,
  offerRoom,
  setPriority,
  saveBookingSettings,
} from "./actions";

const STATUS = {
  pending_dp: ["Menunggu uang muka", "warn"],
  confirmed: ["Uang muka diterima", "ok"],
  expired: ["Kedaluwarsa", ""],
  cancelled: ["Dibatalkan", ""],
  converted: ["Menjadi kontrak", "ok"],
} as const;

const when = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api(["owner", "manager", "prospect"]);
  const manage = can(user.role, "booking.manage");
  const asking = can(user.role, "booking.request");
  const [bookings, waitlist] = await Promise.all([trpc.bookings.list(), trpc.bookings.waitlist()]);
  const vacant = asking ? await trpc.rooms.list() : [];
  const offerable = manage ? await trpc.rooms.list({ status: "available" }) : [];
  const properties = asking ? await trpc.properties.list() : [];
  const inviteCode = manage ? await trpc.bookings.inviteCode() : null;
  const settings = can(user.role, "settings.manage") ? await trpc.settings.get() : null;
  const open = bookings.some((b) => b.status === "pending_dp" || b.status === "confirmed");

  return (
    <>
      <h1>{manage ? "Pemesanan dan daftar tunggu" : "Pesan kamar"}</h1>
      <ErrorBanner message={e} />

      {inviteCode && (
        <p className="card">
          Tautan daftar untuk calon penghuni: <code>/join?kos={inviteCode}</code>
        </p>
      )}
      {settings && (
        <form action={saveBookingSettings} className="card grid">
          <label>
            Uang muka pemesanan (Rp)
            <input name="bookingDp" type="number" min={0} defaultValue={settings.bookingDp} />
          </label>
          <label>
            Batas bayar (jam, 1-168)
            <input
              name="bookingHoldHours"
              type="number"
              min={1}
              max={168}
              defaultValue={settings.bookingHoldHours}
            />
          </label>
          <button type="submit">Simpan aturan</button>
        </form>
      )}

      {asking && !open && (
        <section>
          <h2>Kamar kosong</h2>
          {vacant.length === 0 ? (
            <Empty>Belum ada kamar kosong. Masuk daftar tunggu di bawah.</Empty>
          ) : (
            vacant.map((r) => (
              <form key={r.id} action={createBooking} className="card">
                <input type="hidden" name="roomId" value={r.id} />
                <p>
                  Kamar {r.number} ({r.type}), {rp(r.priceMonthly)} per bulan
                </p>
                <button type="submit">Pesan kamar {r.number}</button>
              </form>
            ))
          )}
        </section>
      )}

      <h2>{manage ? "Pemesanan" : "Pemesanan saya"}</h2>
      {bookings.length === 0 && <Empty>Belum ada pemesanan.</Empty>}
      {bookings.map((b) => (
        <article key={b.id} className="card">
          <h3>
            Kamar {b.roomNumber}
            {manage && `: ${b.applicantName} (${b.applicantEmail})`}{" "}
            <Badge tone={STATUS[b.status][1]}>{STATUS[b.status][0]}</Badge>
          </h3>
          <p>
            Uang muka {rp(b.dpAmount)}
            {b.status === "pending_dp" && `, dibayar sebelum ${when.format(b.expiresAt)} WIB`}
            {b.dpOutcome === "forfeited" && ", hangus karena dibatalkan calon penghuni"}
            {b.dpOutcome === "refund_due" && ", harus dikembalikan kepada calon penghuni"}
          </p>
          {b.status === "confirmed" && (
            <p className="muted">
              {manage
                ? "Bila pihak kos membatalkan, uang muka wajib dikembalikan."
                : "Bila Anda membatalkan, uang muka hangus."}
            </p>
          )}
          <div className="row-actions">
            {manage && b.status === "pending_dp" && (
              <form action={confirmDp}>
                <input type="hidden" name="id" value={b.id} />
                <button type="submit">Tandai uang muka diterima</button>
              </form>
            )}
            {(b.status === "pending_dp" || b.status === "confirmed") && (
              <form action={cancelBooking}>
                <input type="hidden" name="id" value={b.id} />
                <button type="submit" className="secondary">
                  Batalkan
                </button>
              </form>
            )}
          </div>
          {manage && b.status === "confirmed" && (
            <form action={convertBooking} className="grid">
              <input type="hidden" name="id" value={b.id} />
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
                Deposit (Rp)
                <input name="deposit" type="number" min={0} defaultValue={b.dpAmount} />
              </label>
              <button type="submit">Jadikan kontrak</button>
            </form>
          )}
        </article>
      ))}

      <h2>Daftar tunggu</h2>
      {asking &&
        properties
          .filter((p) => !waitlist.some((w) => w.propertyId === p.id))
          .map((p) => (
            <form key={p.id} action={joinWaitlist}>
              <input type="hidden" name="propertyId" value={p.id} />
              <button type="submit" className="secondary">
                Antre di {p.name}
              </button>
            </form>
          ))}
      {waitlist.length === 0 ? (
        <Empty>Daftar tunggu kosong.</Empty>
      ) : (
        <ol>
          {waitlist.map((w) => (
            <li key={w.id}>
              {w.propertyName}, urutan {w.position}
              {w.priority > 0 && ` (prioritas ${w.priority})`}
              {manage && `: ${w.applicantName} (${w.applicantEmail})`}
              {manage && (
                <>
                  <form action={setPriority} className="row-actions">
                    <input type="hidden" name="id" value={w.id} />
                    <input
                      name="priority"
                      type="number"
                      min={0}
                      max={10}
                      defaultValue={w.priority}
                      aria-label={`Prioritas ${w.applicantName}`}
                    />
                    <button type="submit" className="secondary">
                      Simpan prioritas
                    </button>
                  </form>
                  <form action={offerRoom} className="row-actions">
                    <input type="hidden" name="entryId" value={w.id} />
                    <select name="roomId" required aria-label={`Kamar untuk ${w.applicantName}`}>
                      {offerable
                        .filter((r) => r.propertyId === w.propertyId)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            Kamar {r.number}
                          </option>
                        ))}
                    </select>
                    <button type="submit">Tawarkan kamar</button>
                  </form>
                </>
              )}
              <form action={leaveWaitlist}>
                <input type="hidden" name="id" value={w.id} />
                <button type="submit" className="secondary">
                  {manage ? "Hapus dari antrean" : "Keluar dari antrean"}
                </button>
              </form>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
