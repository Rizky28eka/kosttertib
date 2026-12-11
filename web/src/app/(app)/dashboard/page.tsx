import { can, ROOM_STATUS_LABEL, TICKET_STATUS_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Page, PageHeader } from "@/components/app/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
);

function Tile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-sidebar-accent px-3 py-2">
      <span className="block text-xs text-sidebar-foreground/80">{label}</span>
      <b className="text-lg">{value}</b>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}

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
  const vacant = rooms.filter((r) => r.status === "available").length;
  const maintenance = rooms.filter((r) => r.status === "maintenance").length;
  const arrears = invoices.reduce((n, i) => n + i.invoice.total, 0);
  const openTickets = tickets.filter((t) => t.status !== "done");
  const dueSoon = [...invoices].sort((a, b) => a.invoice.dueDate.localeCompare(b.invoice.dueDate));
  const pct = rooms.length ? Math.round((occupied / rooms.length) * 100) : 0;

  const heroClass =
    "border-0 bg-hero text-sidebar-foreground [&_[data-slot=card-description]]:text-sidebar-foreground/80";

  return (
    <Page>
      <PageHeader title="Ringkasan" description={`Halo, ${user.name}.`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {isStaff ? (
          <Card className={heroClass}>
            <CardHeader>
              <CardDescription>Okupansi saat ini</CardDescription>
              <CardTitle className="text-4xl">
                {occupied}/{rooms.length}{" "}
                <span className="text-base font-medium text-sidebar-foreground/80">
                  kamar terisi ({pct}%)
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Tile label="Kosong" value={vacant} />
              <Tile label="Perawatan" value={maintenance} />
              <Tile label="Tunggakan" value={rp(arrears)} />
              <Tile label="Tiket aktif" value={openTickets.length} />
            </CardContent>
          </Card>
        ) : user.role === "prospect" ? (
          <Card className={heroClass}>
            <CardHeader>
              <CardDescription>Kamar yang tersedia</CardDescription>
              <CardTitle className="text-4xl">
                {rooms.length}{" "}
                <span className="text-base font-medium text-sidebar-foreground/80">
                  kamar kosong
                </span>
              </CardTitle>
            </CardHeader>
          </Card>
        ) : !can(user.role, "invoice.list") ? (
          <Card className={heroClass}>
            <CardHeader>
              <CardDescription>Tiket yang perlu dikerjakan</CardDescription>
              <CardTitle className="text-4xl">
                {openTickets.length}{" "}
                <span className="text-base font-medium text-sidebar-foreground/80">
                  tiket aktif
                </span>
              </CardTitle>
            </CardHeader>
          </Card>
        ) : (
          <Card className={heroClass}>
            <CardHeader>
              <CardDescription>Tagihan belum dibayar</CardDescription>
              <CardTitle className="text-4xl">{rp(arrears)}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              <Tile label="Jumlah tagihan" value={invoices.length} />
              <Tile label="Tiket aktif" value={openTickets.length} />
            </CardContent>
          </Card>
        )}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          {can(user.role, "invoice.list") && (
            <Kpi
              label={isStaff ? "Tagihan belum lunas" : "Tagihan terbuka"}
              value={invoices.length}
            />
          )}
          {can(user.role, "ticket.list") && <Kpi label="Tiket aktif" value={openTickets.length} />}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {can(user.role, "invoice.list") && (
          <Card>
            <CardHeader>
              <CardTitle>Tagihan belum lunas</CardTitle>
              <CardDescription>Lima dengan jatuh tempo terdekat.</CardDescription>
            </CardHeader>
            <CardContent>
              {dueSoon.length === 0 ? (
                <Empty>Tidak ada tagihan yang belum lunas.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Periode</TableHead>
                      <TableHead>Kamar</TableHead>
                      <TableHead>Jatuh tempo</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dueSoon.slice(0, 5).map(({ invoice: i, roomNumber }) => (
                      <TableRow key={i.id}>
                        <TableCell>{i.period}</TableCell>
                        <TableCell>{roomNumber}</TableCell>
                        <TableCell>{day(i.dueDate)}</TableCell>
                        <TableCell className="text-right">{rp(i.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
            <CardFooter>
              <Button asChild variant="link" className="px-0">
                <Link href="/invoices">Lihat semua tagihan</Link>
              </Button>
            </CardFooter>
          </Card>
        )}
        {can(user.role, "ticket.list") && (
          <Card>
            <CardHeader>
              <CardTitle>Tiket aktif</CardTitle>
              <CardDescription>Keluhan yang belum selesai.</CardDescription>
            </CardHeader>
            <CardContent>
              {openTickets.length === 0 ? (
                <Empty>Tidak ada tiket aktif.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Judul</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {openTickets.slice(0, 5).map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="whitespace-normal">{t.title}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline">{TICKET_STATUS_LABEL[t.status]}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
            <CardFooter>
              <Button asChild variant="link" className="px-0">
                <Link href="/tickets">Lihat semua tiket</Link>
              </Button>
            </CardFooter>
          </Card>
        )}
      </div>

      {user.role === "prospect" && (
        <Card>
          <CardHeader>
            <CardTitle>Kamar kosong</CardTitle>
          </CardHeader>
          <CardContent>
            {rooms.length === 0 ? (
              <Empty>Belum ada kamar kosong.</Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kamar</TableHead>
                    <TableHead>Tipe</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Harga/bulan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rooms.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.number}</TableCell>
                      <TableCell>{r.type}</TableCell>
                      <TableCell>{ROOM_STATUS_LABEL[r.status]}</TableCell>
                      <TableCell className="text-right">{rp(r.priceMonthly)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {can(user.role, "announcement.list") && (
        <section className="grid grid-cols-1 gap-3">
          <h2 className="m-0 text-lg font-semibold">Pengumuman terbaru</h2>
          {news.length === 0 && <Empty>Belum ada pengumuman.</Empty>}
          {news.slice(0, 3).map((a) => (
            <Card key={a.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {a.title}
                  {a.pinned && <Badge variant="secondary">Disematkan</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm">{a.body}</CardContent>
            </Card>
          ))}
          <Button asChild variant="link" className="justify-start px-0">
            <Link href="/announcements">Lihat semua</Link>
          </Button>
        </section>
      )}
    </Page>
  );
}
