import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { rp } from "@/lib/ui";
import { cancelAgreement, createAgreement, signAgreement, stopRenewal } from "./actions";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmForm } from "@/components/app/confirm-form";
import { EmptyState, ErrorNotice, StatusBadge } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Page, PageHeader } from "@/components/app/page-header";

const STATUS = {
  pending: ["Menunggu tanda tangan", "warn"],
  signed: ["Ditandatangani", "ok"],
  cancelled: ["Dibatalkan", ""],
} as const;

const MONEY = [
  ["electricity", "Listrik"],
  ["water", "Air"],
  ["internet", "Internet"],
  ["deposit", "Deposit"],
] as const;

export default async function AgreementsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api(["owner", "manager", "tenant"]);
  const manage = can(user.role, "agreement.manage");
  const agreements = await trpc.agreements.list();
  const [rooms, tenants] = manage
    ? await Promise.all([trpc.rooms.list({ status: "available" }), trpc.tenants.list()])
    : [[], []];
  const renewing = can(user.role, "agreement.sign")
    ? (await trpc.contracts.list()).filter(
        (x) => x.contract.status === "active" && x.contract.autoRenew,
      )
    : [];

  return (
    <Page>
      <PageHeader
        title="Kontrak digital"
        description="Perjanjian sewa yang ditandatangani penghuni lewat akunnya."
        actions={
          manage && (
            <FormDialog
              trigger="Buat draf perjanjian"
              title="Buat draf perjanjian"
              description="Penghuni menandatangani lewat akunnya; kontrak aktif setelah itu."
            >
              <form action={createAgreement} className="grid gap-4 sm:grid-cols-2">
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
                  Penghuni (harus punya akun)
                  <NativeSelect name="tenantId" required>
                    {tenants
                      .filter((t) => t.userId)
                      .map((t) => (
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
                {MONEY.map(([name, label]) => (
                  <Field key={name}>
                    {label}
                    <Input name={name} type="number" min={0} defaultValue={0} />
                  </Field>
                ))}
                <Field>
                  Tenggang berhenti (hari)
                  <Input
                    name="renewalNoticeDays"
                    type="number"
                    min={7}
                    max={90}
                    defaultValue={30}
                  />
                </Field>
                <Field className="flex items-center gap-2 font-normal sm:col-span-2">
                  <Checkbox name="autoRenew" />
                  Perpanjang otomatis
                </Field>
                <Button type="submit" className="sm:col-span-2">
                  Buat draf
                </Button>
              </form>
            </FormDialog>
          )
        }
      />
      <ErrorNotice message={e} />

      {renewing.map(({ contract: c, roomNumber }) => (
        <Card key={c.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm">
              Kontrak kamar {roomNumber} berakhir {c.endDate}.{" "}
              {c.stopRequestedAt
                ? "Anda sudah mengajukan berhenti; kontrak tidak diperpanjang."
                : `Diperpanjang otomatis ${c.termMonths} bulan, kecuali diajukan berhenti sebelum ${c.renewalNoticeDays} hari terakhir.`}
            </p>
            {!c.stopRequestedAt && (
              <form action={stopRenewal}>
                <input type="hidden" name="contractId" value={c.id} />
                <Button variant="outline" type="submit">
                  Jangan perpanjang kontrak saya
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      ))}

      {agreements.length === 0 && <EmptyState>Belum ada perjanjian.</EmptyState>}
      {agreements.map((a) => (
        <Card key={a.id}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Kamar {a.roomNumber}, {a.tenantName}
              <StatusBadge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</StatusBadge>
            </CardTitle>
            <CardDescription>
              {a.startDate} s.d. {a.endDate}, {rp(a.rent)} per bulan
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Accordion
              type="single"
              collapsible
              defaultValue={a.status === "pending" && !manage ? "doc" : undefined}
            >
              <AccordionItem value="doc">
                <AccordionTrigger>Baca isi perjanjian</AccordionTrigger>
                <AccordionContent className="grid gap-2">
                  <pre className="m-0 max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
                    {a.documentText}
                  </pre>
                  <p className="m-0 text-xs break-all text-muted-foreground">
                    Sidik digital: {a.documentHash}
                  </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
            {a.signedFileId && (
              <Button asChild variant="outline" className="justify-self-start">
                <a href={`/api/files/${a.signedFileId}`} target="_blank" rel="noreferrer">
                  Unduh PDF yang ditandatangani
                </a>
              </Button>
            )}
            {a.status === "pending" && can(user.role, "agreement.sign") && (
              <form
                action={signAgreement}
                className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"
              >
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="documentHash" value={a.documentHash} />
                <Field>
                  Ketik nama lengkap Anda
                  <Input name="fullName" required autoComplete="name" />
                </Field>
                <Field>
                  Kata sandi akun
                  <Input name="password" type="password" required autoComplete="current-password" />
                </Field>
                <Field className="flex items-center gap-2 font-normal sm:col-span-2">
                  <Checkbox required />
                  Saya sudah membaca dan menyetujui isinya
                </Field>
                <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
                  Tandatangani
                </Button>
              </form>
            )}
            {a.status === "pending" && manage && (
              <div>
                <ConfirmForm
                  action={cancelAgreement}
                  fields={{ id: a.id }}
                  trigger="Batalkan draf"
                  size="default"
                  title="Batalkan draf perjanjian?"
                  description="Draf ini tidak akan bisa ditandatangani lagi."
                />
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </Page>
  );
}
