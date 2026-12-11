"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BedDouble,
  CalendarCheck,
  ClipboardCheck,
  CreditCard,
  FileSignature,
  FileText,
  Gauge,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  Map,
  Megaphone,
  Percent,
  Receipt,
  ScrollText,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

export type NavGroup = { title: string; items: { href: string; label: string }[] };

const ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/rooms": BedDouble,
  "/floors": Map,
  "/tenants": Users,
  "/contracts": FileText,
  "/agreements": FileSignature,
  "/bookings": CalendarCheck,
  "/handovers": ClipboardCheck,
  "/invoices": Receipt,
  "/payments": CreditCard,
  "/finance": Percent,
  "/meters": Gauge,
  "/expenses": Wallet,
  "/tickets": LifeBuoy,
  "/announcements": Megaphone,
  "/listing": Globe,
  "/staff": UserCog,
  "/audit": ScrollText,
};

/** Menu samping. Hanya kemudahan; izin sebenarnya diperiksa di server. */
export function AppSidebar({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  // Di ponsel menu berupa Sheet; tutup setelah halaman dipilih.
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar variant="inset">
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="px-2 py-1 text-lg font-extrabold"
          onClick={() => setOpenMobile(false)}
        >
          KostTertib
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.title}>
            <SidebarGroupLabel>{g.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((i) => {
                  const Icon = ICONS[i.href];
                  return (
                    <SidebarMenuItem key={i.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={path === i.href || path.startsWith(`${i.href}/`)}
                      >
                        <Link href={i.href} onClick={() => setOpenMobile(false)}>
                          {Icon && <Icon />}
                          <span>{i.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
