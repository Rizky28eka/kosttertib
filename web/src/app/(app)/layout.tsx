import type { Metadata } from "next";
import Link from "next/link";
import { can, ROLE_LABEL, type Action } from "@kosttertib/shared";
import { api, requireUser } from "@/lib/session";
import { logoutAction } from "../login/actions";
import { DemoNotice } from "@/components/DemoNotice";

const NAV: { href: string; label: string; action: Action }[] = [
  { href: "/dashboard", label: "Ringkasan", action: "announcement.list" },
  { href: "/rooms", label: "Kamar", action: "room.list" },
  { href: "/floors", label: "Denah", action: "room.manage" },
  { href: "/tenants", label: "Penghuni", action: "tenant.list" },
  { href: "/contracts", label: "Kontrak", action: "contract.list" },
  { href: "/agreements", label: "Kontrak digital", action: "agreement.list" },
  { href: "/bookings", label: "Pemesanan", action: "booking.list" },
  { href: "/handovers", label: "Serah terima", action: "handover.list" },
  { href: "/invoices", label: "Tagihan", action: "invoice.list" },
  { href: "/payments", label: "Pembayaran", action: "payment.list" },
  { href: "/finance", label: "Denda", action: "invoice.generate" },
  { href: "/meters", label: "Meter", action: "meter.manage" },
  { href: "/expenses", label: "Pengeluaran", action: "expense.manage" },
  { href: "/listing", label: "Halaman publik", action: "listing.manage" },
  { href: "/tickets", label: "Tiket", action: "ticket.list" },
  { href: "/announcements", label: "Pengumuman", action: "announcement.list" },
  { href: "/staff", label: "Staf", action: "staff.manage" },
  { href: "/audit", label: "Log audit", action: "audit.read" },
];

// Halaman di balik masuk tidak untuk mesin pencari.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const { trpc } = await api();
  const { unread } = await trpc.notifications.list();
  return (
    <>
      <DemoNotice />
      <header className="top">
        <strong>KostTertib</strong>
        {/* Menu hanya kemudahan; izin sebenarnya diperiksa di server. */}
        <nav aria-label="Menu utama">
          {NAV.filter((n) => can(user.role, n.action)).map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
        <span className="muted">
          {user.name} ({ROLE_LABEL[user.role]})
        </span>
        <Link href="/notifications" className="top-link">
          Notifikasi{unread > 0 && ` (${unread})`}
        </Link>
        <Link href="/privacy" className="top-link">
          Data saya
        </Link>
        <form action={logoutAction}>
          <button className="secondary" type="submit">
            Keluar
          </button>
        </form>
      </header>
      <main>{children}</main>
    </>
  );
}
