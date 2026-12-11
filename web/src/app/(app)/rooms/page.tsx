import { can, ROOM_STATUS_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import { createProperty, createRoom, setRoomStatus } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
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

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const [rooms, properties] = await Promise.all([trpc.rooms.list(), trpc.properties.list()]);
  const manage = can(user.role, "room.manage");
  return (
    <Page>
      <PageHeader
        title="Kamar"
        description="Status dan harga seluruh kamar."
        actions={
          <>
            {can(user.role, "property.manage") && (
              <FormDialog
                trigger="Tambah properti"
                title="Tambah properti"
                description="Nama dan alamat kos."
                variant="outline"
              >
                <form action={createProperty} className="grid gap-4">
                  <Field>
                    Nama kos
                    <Input name="name" required minLength={2} />
                  </Field>
                  <Field>
                    Alamat
                    <Input name="address" />
                  </Field>
                  <Button type="submit">Tambah properti</Button>
                </form>
              </FormDialog>
            )}
            {manage && properties.length > 0 && (
              <FormDialog
                trigger="Tambah kamar"
                title="Tambah kamar"
                description="Kamar baru di salah satu properti."
              >
                <form action={createRoom} className="grid gap-4">
                  <Field>
                    Properti
                    <NativeSelect name="propertyId" required>
                      {properties.map((p) => (
                        <NativeSelectOption key={p.id} value={p.id}>
                          {p.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Nomor
                    <Input name="number" required />
                  </Field>
                  <Field>
                    Tipe
                    <Input name="type" defaultValue="Standar" />
                  </Field>
                  <Field>
                    Harga/bulan (Rp)
                    <Input name="priceMonthly" type="number" min={0} required />
                  </Field>
                  <Field>
                    Fasilitas (pisah koma)
                    <Input name="facilities" placeholder="Kasur, Lemari" />
                  </Field>
                  <Button type="submit">Tambah kamar</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {rooms.length === 0 ? (
        <EmptyState>
          {user.role === "prospect" ? "Belum ada kamar kosong." : "Belum ada kamar."}
        </EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No.</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead>Harga</TableHead>
                  <TableHead>Fasilitas</TableHead>
                  <TableHead>Status</TableHead>
                  {manage && <TableHead>Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rooms.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.number}</TableCell>
                    <TableCell>{r.type}</TableCell>
                    <TableCell>{rp(r.priceMonthly)}</TableCell>
                    <TableCell>{r.facilities.join(", ") || "-"}</TableCell>
                    <TableCell>
                      <StatusBadge
                        tone={
                          r.status === "available" ? "ok" : r.status === "maintenance" ? "warn" : ""
                        }
                      >
                        {ROOM_STATUS_LABEL[r.status]}
                      </StatusBadge>
                    </TableCell>
                    {manage && (
                      <TableCell>
                        {r.status !== "occupied" && (
                          <form action={setRoomStatus}>
                            <input type="hidden" name="id" value={r.id} />
                            <input
                              type="hidden"
                              name="status"
                              value={r.status === "available" ? "maintenance" : "available"}
                            />
                            <Button variant="outline" size="sm" type="submit">
                              {r.status === "available" ? "Tandai perbaikan" : "Tandai kosong"}
                            </Button>
                          </form>
                        )}
                      </TableCell>
                    )}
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
