import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { eraseAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState, ErrorNotice } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { Input } from "@/components/ui/input";
import { Page, PageHeader } from "@/components/app/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const TYPE = { export: "Salinan data", erasure: "Hapus akun" } as const;
const STATUS = { completed: "Selesai", rejected: "Ditolak" } as const;
const when = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const requests = can(user.role, "audit.read") ? await trpc.privacy.requests() : null;
  return (
    <Page>
      <PageHeader
        title="Data pribadi saya"
        description="Unduh salinan data atau hapus akun Anda."
      />
      <ErrorNotice message={e} />
      <Card>
        <CardHeader>
          <CardTitle>Unduh salinan data</CardTitle>
          <CardDescription>
            Berkas JSON berisi data Anda. Masukkan kata sandi untuk memastikan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/api/privacy/export" method="post" className="grid gap-4 sm:grid-cols-2">
            <Field>
              Kata sandi
              <Input name="password" type="password" required autoComplete="current-password" />
            </Field>
            <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
              Unduh data saya
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Hapus akun</CardTitle>
          <CardDescription>
            Nama, email, telepon, sesi, dan foto keluhan Anda dihapus dan tidak bisa dikembalikan.
            Catatan tagihan dan pembayaran, bukti bayar, perjanjian yang sudah ditandatangani, dan
            log audit tetap disimpan sebagai arsip.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={eraseAction} className="grid gap-4 sm:grid-cols-2">
            <Field>
              Kata sandi
              <Input name="password" type="password" required autoComplete="current-password" />
            </Field>
            <Field className="flex items-center gap-2 font-normal">
              <Checkbox required />
              Saya paham tindakan ini tidak bisa dibatalkan
            </Field>
            <Button
              variant="destructive"
              type="submit"
              className="sm:col-span-2 sm:justify-self-start"
            >
              Hapus akun saya
            </Button>
          </form>
        </CardContent>
      </Card>
      {requests && (
        <>
          <h2 className="text-lg font-semibold">Catatan permintaan data</h2>
          {requests.length === 0 ? (
            <EmptyState>Belum ada permintaan.</EmptyState>
          ) : (
            <Card className="py-2">
              <CardContent className="px-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Waktu</TableHead>
                      <TableHead>Pengguna</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead>Hasil</TableHead>
                      <TableHead>Catatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {requests.map(({ request: r, userName }) => (
                      <TableRow key={r.id}>
                        <TableCell>{when.format(r.createdAt)}</TableCell>
                        <TableCell>{userName}</TableCell>
                        <TableCell>{TYPE[r.type]}</TableCell>
                        <TableCell>{STATUS[r.status]}</TableCell>
                        <TableCell>{r.note || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
