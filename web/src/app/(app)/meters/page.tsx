import { currentPeriod } from "@/server/services/invoicing";
import { api } from "@/lib/session";
import { recordMeter } from "../finance-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorNotice } from "@/components/app/feedback";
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

const KIND = { electricity: "Listrik (kWh)", water: "Air (m³)" } as const;

export default async function MetersPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { trpc } = await api(["owner", "manager"]);
  const [rooms, readings] = await Promise.all([trpc.rooms.list(), trpc.meters.list()]);
  const roomNo = new Map(rooms.map((r) => [r.id, r.number]));
  return (
    <Page>
      <PageHeader
        title="Meter listrik dan air"
        description="Bacaan bulanan untuk tagihan variabel."
        actions={
          <>
            {rooms.length > 0 && (
              <FormDialog
                trigger="Catat meter"
                title="Catat bacaan meter"
                description="Catat angka meter kumulatif. Tagihan bulan berikutnya memakai selisih dengan bacaan bulan sebelumnya dikali tarif."
              >
                <form action={recordMeter} className="grid gap-4">
                  <Field>
                    Kamar
                    <NativeSelect name="roomId" required>
                      {rooms.map((r) => (
                        <NativeSelectOption key={r.id} value={r.id}>
                          {r.number}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Jenis
                    <NativeSelect name="kind">
                      <NativeSelectOption value="electricity">Listrik (kWh)</NativeSelectOption>
                      <NativeSelectOption value="water">Air (m³)</NativeSelectOption>
                    </NativeSelect>
                  </Field>
                  <Field>
                    Periode
                    <Input name="period" type="month" defaultValue={currentPeriod()} required />
                  </Field>
                  <Field>
                    Angka meter
                    <Input name="reading" type="number" min={0} required />
                  </Field>
                  <Button type="submit">Simpan bacaan</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />
      {rooms.length === 0 && <EmptyState>Tambahkan kamar terlebih dahulu.</EmptyState>}
      {readings.length === 0 ? (
        <EmptyState>Belum ada bacaan meter.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Kamar</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Angka</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {readings.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{m.period}</TableCell>
                    <TableCell>{roomNo.get(m.roomId) ?? "-"}</TableCell>
                    <TableCell>{KIND[m.kind]}</TableCell>
                    <TableCell>{m.reading}</TableCell>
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
