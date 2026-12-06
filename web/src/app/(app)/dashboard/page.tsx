import Link from "next/link";
import { can, ROOM_STATUS_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Empty, rp } from "@/lib/ui";

export default async function Dashboard() {
  const { user, trpc } = await api();
  const isStaff = user.role === "owner" || user.role === "manager";
  const rooms = can(user.role, "room.list") ? await trpc.rooms.list() : [];
  const invoices = can(user.role, "invoice.list")
    ? await trpc.invoices.list({ status: "unpaid" })
    : [];
  const tickets = can(user.role, "ticket.list") ? await trpc.tickets.list() : [];
  const news = can(user.role, "announcement.list") ? await trpc.announcements.list() : [];
  const occupied = rooms.filter((r) => r.status === "occupied").length;
  const arrears = invoices.reduce((n, i) => n + i.invoice.total, 0);
  const openTickets = tickets.filter((t) => t.status !== "done").length;

  return (
    <>
      <h1>Ringkasan</h1>
      <div className="stats">
        {isStaff && (
          <div className="card stat">
            <b>
              {occupied}/{rooms.length}
            </b>
            kamar terisi
          </div>
        )}
        {can(user.role, "invoice.list") && (
          <div className="card stat">
            <b>{rp(arrears)}</b>
            {isStaff ? "tunggakan (belum lunas)" : "tagihan belum dibayar"}
          </div>
        )}
        {can(user.role, "ticket.list") && (
          <div className="card stat">
            <b>{openTickets}</b>tiket aktif
          </div>
        )}
      </div>
      {user.role === "prospect" && (
        <>
          <h2>Kamar kosong</h2>
          {rooms.length === 0 ? (
            <Empty>Belum ada kamar kosong.</Empty>
          ) : (
            <ul>
              {rooms.map((r) => (
                <li key={r.id}>
                  Kamar {r.number} ({r.type}) {rp(r.priceMonthly)}/bulan,{" "}
                  {ROOM_STATUS_LABEL[r.status]}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {can(user.role, "announcement.list") && (
        <>
          <h2>Pengumuman terbaru</h2>
          {news.length === 0 && <Empty>Belum ada pengumuman.</Empty>}
          {news.slice(0, 3).map((a) => (
            <div className="card" key={a.id}>
              <strong>{a.title}</strong> {a.pinned && "📌"}
              <p>{a.body}</p>
            </div>
          ))}
          <Link href="/announcements">Lihat semua</Link>
        </>
      )}
    </>
  );
}
