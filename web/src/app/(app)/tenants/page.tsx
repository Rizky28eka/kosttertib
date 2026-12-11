import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { createTenant } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorNotice } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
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

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const tenants = await trpc.tenants.list();
  return (
    <Page>
      <PageHeader
        title="Penghuni"
        actions={
          <>
            {can(user.role, "tenant.manage") && (
              <FormDialog
                trigger="Tambah penghuni"
                title="Tambah penghuni"
                description="Data penghuni. Akun masuk bersifat opsional."
              >
                <form action={createTenant} className="grid gap-4">
                  <Field>
                    Nama
                    <Input name="name" required minLength={2} />
                  </Field>
                  <Field>
                    Telepon
                    <Input name="phone" />
                  </Field>
                  <Field>
                    Email akun (opsional)
                    <Input name="email" type="email" />
                  </Field>
                  <Field>
                    Kata sandi awal
                    <Input
                      name="password"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                    />
                  </Field>
                  <Button type="submit">Tambah penghuni</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {tenants.length === 0 ? (
        <EmptyState>Belum ada penghuni.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>Telepon</TableHead>
                  <TableHead>Akun masuk</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenants.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>{t.name}</TableCell>
                    <TableCell>{t.phone || "-"}</TableCell>
                    <TableCell>{t.userId ? "Ada" : "Tidak ada"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Page>
  );
}
