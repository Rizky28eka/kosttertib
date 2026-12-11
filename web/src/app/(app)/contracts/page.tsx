import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import { createContract, endContract } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmForm } from "@/components/app/confirm-form";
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

export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const manage = can(user.role, "contract.manage");
  const contracts = await trpc.contracts.list();
  const [rooms, tenants] = manage
    ? await Promise.all([trpc.rooms.list({ status: "available" }), trpc.tenants.list()])
    : [[], []];
  return (
    <Page>
      <PageHeader
        title={manage ? "Kontrak dan deposit" : "Kontrak saya"}
        description="Masa sewa, harga, dan status deposit."
        actions={
          <>
            {manage && (
              <FormDialog
                trigger="Buat kontrak"
                title="Buat kontrak"
                description="Pilih kamar kosong dan penghuni, lalu atur sewa dan deposit."
              >
                <form action={createContract} className="grid gap-4">
                  <Field>
                    Kamar kosong
                    <NativeSelect name="roomId" required>
                      {rooms.map((r) => (
                        <NativeSelectOption key={r.id} value={r.id}>
                          {r.number} ({rp(r.priceMonthly)})
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Penghuni
                    <NativeSelect name="tenantId" required>
                      {tenants.map((t) => (
                        <NativeSelectOption key={t.id} value={t.id}>
                          {t.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field>
                    Mulai
                    <Input name="startDate" type="date" required />
                  </Field>
                  <Field>
                    Berakhir
                    <Input name="endDate" type="date" required />
                  </Field>
                  <Field>
                    Jatuh tempo tgl (1-28)
                    <Input name="dueDay" type="number" min={1} max={28} defaultValue={5} />
                  </Field>
                  <Field>
                    Sewa (kosong = harga kamar)
                    <Input name="rent" type="number" min={0} />
                  </Field>
                  <Field>
                    Listrik
                    <Input name="electricity" type="number" min={0} defaultValue={0} />
                  </Field>
                  <Field>
                    Air
                    <Input name="water" type="number" min={0} defaultValue={0} />
                  </Field>
                  <Field>
                    Internet
                    <Input name="internet" type="number" min={0} defaultValue={0} />
                  </Field>
                  <Field>
                    Deposit
                    <Input name="deposit" type="number" min={0} defaultValue={0} />
                  </Field>
                  <Button type="submit">Buat kontrak</Button>
                </form>
              </FormDialog>
            )}
          </>
        }
      />
      <ErrorNotice message={e} />

      {contracts.length === 0 ? (
        <EmptyState>Belum ada kontrak.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kamar</TableHead>
                  <TableHead>Penghuni</TableHead>
                  <TableHead>Periode</TableHead>
                  <TableHead className="text-right">Sewa</TableHead>
                  <TableHead className="text-right">Deposit</TableHead>
                  <TableHead>Status</TableHead>
                  {manage && <TableHead>Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {contracts.map(({ contract: c, roomNumber, tenantName }) => (
                  <TableRow key={c.id}>
                    <TableCell>{roomNumber}</TableCell>
                    <TableCell>{tenantName}</TableCell>
                    <TableCell>
                      {c.startDate} s.d. {c.endDate}
                    </TableCell>
                    <TableCell className="text-right">{rp(c.rent)}</TableCell>
                    <TableCell className="text-right">
                      {rp(c.deposit)}{" "}
                      <StatusBadge tone={c.depositStatus === "held" ? "warn" : ""}>
                        {
                          { held: "ditahan", returned: "dikembalikan", forfeited: "hangus" }[
                            c.depositStatus
                          ]
                        }
                      </StatusBadge>
                      {c.depositDeducted > 0 && <div>Dipotong {rp(c.depositDeducted)}</div>}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={c.status === "active" ? "ok" : ""}>
                        {c.status === "active" ? "Aktif" : "Berakhir"}
                      </StatusBadge>
                    </TableCell>
                    {manage && (
                      <TableCell>
                        {c.status === "active" && (
                          <ConfirmForm
                            action={endContract}
                            fields={{ id: c.id }}
                            trigger="Akhiri"
                            title={`Akhiri kontrak kamar ${roomNumber}?`}
                            description="Kontrak ditutup dan kamar kembali kosong. Pilih nasib deposit."
                          >
                            <NativeSelect name="depositOutcome" aria-label="Nasib deposit">
                              <NativeSelectOption value="returned">
                                Deposit dikembalikan
                              </NativeSelectOption>
                              <NativeSelectOption value="forfeited">
                                Deposit hangus
                              </NativeSelectOption>
                            </NativeSelect>
                          </ConfirmForm>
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
