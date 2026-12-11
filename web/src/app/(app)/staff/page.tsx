import { ROLE_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { createStaff, deactivateStaff } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmForm } from "@/components/app/confirm-form";
import { ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Page, PageHeader } from "@/components/app/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api(["owner"]);
  const staff = await trpc.staff.list();
  return (
    <Page>
      <PageHeader
        title="Staf dan akun"
        description="Orang yang boleh mengelola kos ini."
        actions={
          <>
            <FormDialog
              trigger="Tambah staf"
              title="Tambah staf"
              description="Pengelola atau teknisi baru. Mereka masuk dengan email dan kata sandi."
            >
              <form action={createStaff} className="grid gap-4">
                <Field>
                  Nama
                  <Input name="name" required minLength={2} />
                </Field>
                <Field>
                  Email
                  <Input name="email" type="email" required />
                </Field>
                <Field>
                  Kata sandi awal
                  <Input
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </Field>
                <Field>
                  Peran
                  <NativeSelect name="role">
                    <NativeSelectOption value="manager">Pengelola</NativeSelectOption>
                    <NativeSelectOption value="technician">Teknisi</NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Button type="submit">Tambah staf</Button>
              </form>
            </FormDialog>
          </>
        }
      />
      <ErrorNotice message={e} />

      <Card className="py-2">
        <CardContent className="px-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Peran</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{s.name}</TableCell>
                  <TableCell>{s.email}</TableCell>
                  <TableCell>{ROLE_LABEL[s.role]}</TableCell>
                  <TableCell>
                    <StatusBadge tone={s.active ? "ok" : "bad"}>
                      {s.active ? "Aktif" : "Nonaktif"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    {s.active && s.id !== user.id && (
                      <ConfirmForm
                        action={deactivateStaff}
                        fields={{ id: s.id }}
                        trigger="Cabut akses"
                        title={`Cabut akses ${s.name}?`}
                        description="Akun ini tidak bisa masuk lagi. Riwayat tindakannya tetap tersimpan di log audit."
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Page>
  );
}
