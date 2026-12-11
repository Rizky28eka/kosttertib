import type { Metadata } from "next";
import { can, ROLE_LABEL, type Action } from "@kosttertib/shared";
import { api, requireUser } from "@/lib/session";
import { logoutAction } from "../login/actions";
import { DemoNotice } from "@/components/DemoNotice";
import { UserMenu } from "@/components/app/user-menu";
import { AppSidebar, type NavGroup } from "@/components/AppSidebar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Toaster } from "@/components/ui/sonner";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";

const NAV: { group: string; href: string; label: string; action: Action }[] = [
  { group: "Utama", href: "/dashboard", label: "Ringkasan", action: "announcement.list" },
  { group: "Properti", href: "/rooms", label: "Kamar", action: "room.list" },
  { group: "Properti", href: "/floors", label: "Denah", action: "room.manage" },
  { group: "Properti", href: "/tenants", label: "Penghuni", action: "tenant.list" },
  { group: "Properti", href: "/contracts", label: "Kontrak", action: "contract.list" },
  { group: "Properti", href: "/agreements", label: "Kontrak digital", action: "agreement.list" },
  { group: "Properti", href: "/bookings", label: "Pemesanan", action: "booking.list" },
  { group: "Properti", href: "/handovers", label: "Serah terima", action: "handover.list" },
  { group: "Keuangan", href: "/invoices", label: "Tagihan", action: "invoice.list" },
  { group: "Keuangan", href: "/payments", label: "Pembayaran", action: "payment.list" },
  { group: "Keuangan", href: "/finance", label: "Denda", action: "invoice.generate" },
  { group: "Keuangan", href: "/meters", label: "Meter", action: "meter.manage" },
  { group: "Keuangan", href: "/expenses", label: "Pengeluaran", action: "expense.manage" },
  { group: "Layanan", href: "/tickets", label: "Tiket", action: "ticket.list" },
  { group: "Layanan", href: "/announcements", label: "Pengumuman", action: "announcement.list" },
  { group: "Layanan", href: "/listing", label: "Halaman publik", action: "listing.manage" },
  { group: "Pengaturan", href: "/staff", label: "Staf", action: "staff.manage" },
  { group: "Pengaturan", href: "/audit", label: "Log audit", action: "audit.read" },
];

// Halaman di balik masuk tidak untuk mesin pencari.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const { trpc } = await api();
  const { unread } = await trpc.notifications.list();
  const groups: NavGroup[] = [];
  for (const n of NAV.filter((n) => can(user.role, n.action))) {
    let g = groups.find((x) => x.title === n.group);
    if (!g) groups.push((g = { title: n.group, items: [] }));
    g.items.push({ href: n.href, label: n.label });
  }
  return (
    <>
      {/* Sebelum konten agar siap menerima galat dari halaman. */}
      <Toaster />
      <DemoNotice />
      <SidebarProvider>
        <AppSidebar groups={groups} />
        <SidebarInset className="min-w-0">
          <header className="flex items-center gap-2 border-b px-4 py-2">
            <SidebarTrigger aria-label="Buka atau tutup menu" />
            <Separator orientation="vertical" className="mr-1 h-5" />
            <Badge variant="secondary">{ROLE_LABEL[user.role]}</Badge>
            <div className="ml-auto">
              <UserMenu
                name={user.name}
                role={ROLE_LABEL[user.role]}
                unread={unread}
                logout={logoutAction}
              />
            </div>
          </header>
          <main className="w-full min-w-0">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </>
  );
}
