import { can, HANDOVER_CONDITION_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import { HandoverForm } from "@/components/HandoverForm";
import { confirmHandover, overrideHandover, saveHandover } from "./actions";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmForm } from "@/components/app/confirm-form";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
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

const TYPE = { checkin: "Masuk", checkout: "Keluar" } as const;

export default async function HandoversPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; c?: string; t?: string }>;
}) {
  const { e, c, t } = await searchParams;
  const { user, trpc } = await api(["owner", "manager", "tenant"]);
  const manage = can(user.role, "handover.manage");
  const handovers = await trpc.handovers.list();
  const contracts = manage
    ? (await trpc.contracts.list()).filter((x) => x.contract.status === "active")
    : [];
  const picked = contracts.find((x) => x.contract.id === c);
  const type = t === "checkout" ? "checkout" : "checkin";
  const existing = handovers.find((h) => h.contractId === c && h.type === type);
  const checkin = handovers.find((h) => h.contractId === c && h.type === "checkin");

  return (
    <Page>
      <PageHeader
        title="Serah terima kamar"
        description="Daftar periksa kondisi kamar saat masuk dan keluar, lengkap dengan foto."
      />
      <ErrorNotice message={e} />
      {manage && (
        <Card>
          <CardHeader>
            <CardTitle>Isi serah terima</CardTitle>
            <CardDescription>Pilih kontrak aktif lalu jenis serah terimanya.</CardDescription>
          </CardHeader>
          <CardContent>
            {contracts.length === 0 ? (
              <EmptyState>Belum ada kontrak aktif.</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kamar</TableHead>
                    <TableHead>Penghuni</TableHead>
                    <TableHead className="text-right">Serah terima</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contracts.map((x) => (
                    <TableRow key={x.contract.id}>
                      <TableCell>{x.roomNumber}</TableCell>
                      <TableCell>{x.tenantName}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/handovers?c=${x.contract.id}&t=checkin`}>Masuk</Link>
                          </Button>
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/handovers?c=${x.contract.id}&t=checkout`}>Keluar</Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
      {picked && (
        <Card aria-labelledby="form-title">
          <CardHeader>
            <CardTitle id="form-title">
              Serah terima {TYPE[type].toLowerCase()}, kamar {picked.roomNumber}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {existing?.confirmedAt || existing?.overriddenAt ? (
              <EmptyState>Sudah diputuskan dan tidak bisa diubah.</EmptyState>
            ) : (
              <HandoverForm
                key={`${picked.contract.id}-${type}`}
                contractId={picked.contract.id}
                type={type}
                deposit={picked.contract.deposit}
                // Serah terima keluar berangkat dari daftar saat masuk agar bisa dibandingkan.
                initial={existing?.items ?? (type === "checkout" ? (checkin?.items ?? []) : [])}
                initialDeduction={existing?.deductionAmount ?? 0}
                save={saveHandover}
              />
            )}
          </CardContent>
        </Card>
      )}
      <h2 className="text-lg font-semibold">Catatan serah terima</h2>
      {handovers.length === 0 && <EmptyState>Belum ada serah terima.</EmptyState>}
      {handovers.map((h) => (
        <Card key={h.id}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {TYPE[h.type]}, kamar {h.roomNumber} ({h.tenantName})
              <StatusBadge tone={h.confirmedAt ? "ok" : "warn"}>
                {h.confirmedAt
                  ? "Disetujui"
                  : h.overriddenAt
                    ? "Diberlakukan pemilik"
                    : "Menunggu persetujuan penghuni"}
              </StatusBadge>
            </CardTitle>
            {(h.type === "checkout" || h.overrideReason) && (
              <CardDescription>
                {h.type === "checkout" && `Potongan deposit: ${rp(h.deductionAmount)}. `}
                {h.overrideReason && `Alasan pemilik: ${h.overrideReason}`}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="grid gap-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Barang</TableHead>
                  <TableHead>Kondisi</TableHead>
                  <TableHead>Catatan</TableHead>
                  <TableHead>Foto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {h.items.map((i) => (
                  <TableRow key={i.name}>
                    <TableCell>{i.name}</TableCell>
                    <TableCell>{HANDOVER_CONDITION_LABEL[i.condition]}</TableCell>
                    <TableCell className="whitespace-normal">{i.note || "-"}</TableCell>
                    <TableCell>
                      {i.photoIds.length === 0 ? (
                        "-"
                      ) : (
                        <span className="flex gap-2">
                          {i.photoIds.map((id, n) => (
                            <a
                              key={id}
                              href={`/api/files/${id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline underline-offset-4"
                            >
                              Foto {n + 1}
                            </a>
                          ))}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-wrap items-start gap-2">
              {!h.confirmedAt && !h.overriddenAt && can(user.role, "handover.confirm") && (
                <form action={confirmHandover} className="grid gap-2">
                  <input type="hidden" name="id" value={h.id} />
                  <p className="m-0 text-sm text-muted-foreground">
                    Periksa daftar di atas. Setelah disetujui, isinya tidak bisa diubah.
                  </p>
                  <Button type="submit" className="justify-self-start">
                    Saya setuju dengan daftar ini
                  </Button>
                </form>
              )}
              {!h.confirmedAt &&
                !h.overriddenAt &&
                h.deductionAmount > 0 &&
                can(user.role, "handover.override") && (
                  <ConfirmForm
                    action={overrideHandover}
                    fields={{ id: h.id }}
                    trigger="Berlakukan potongan"
                    size="default"
                    title="Berlakukan potongan tanpa persetujuan penghuni?"
                    description="Potongan deposit berlaku walau penghuni belum setuju. Alasannya dicatat di log audit."
                  >
                    <Field>
                      Alasan memberlakukan tanpa persetujuan penghuni
                      <Input name="reason" required minLength={10} maxLength={500} />
                    </Field>
                  </ConfirmForm>
                )}
            </div>
          </CardContent>
        </Card>
      ))}
    </Page>
  );
}
