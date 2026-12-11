import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { FloorPlan } from "@/components/FloorPlan";
import { createFloor, deleteFloor, deleteProperty, saveLayout } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmForm } from "@/components/app/confirm-form";
import { EmptyState, ErrorNotice } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { FormDialog } from "@/components/app/form-dialog";
import { Input } from "@/components/ui/input";
import { LinkTabs } from "@/components/app/link-tabs";
import { Page, PageHeader } from "@/components/app/page-header";

export default async function FloorsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; p?: string }>;
}) {
  const { e, p } = await searchParams;
  const { user, trpc } = await api(["owner", "manager"]);
  const properties = await trpc.properties.list();
  const property = properties.find((x) => x.id === p) ?? properties[0];
  if (!property)
    return (
      <Page>
        <PageHeader title="Denah" description="Susun posisi kamar di tiap lantai." />
        <EmptyState>Tambahkan properti lewat menu Kamar terlebih dahulu.</EmptyState>
      </Page>
    );
  const [floors, rooms] = await Promise.all([
    trpc.floors.list({ propertyId: property.id }),
    trpc.rooms.list({ propertyId: property.id }),
  ]);
  const unplaced = rooms
    .filter((r) => r.floorId === null)
    .map((r) => ({ id: r.id, number: r.number, status: r.status, x: null, y: null }));

  return (
    <Page>
      <PageHeader
        title="Denah"
        description="Susun posisi kamar di tiap lantai dan pantau okupansinya."
        actions={
          <>
            <FormDialog
              trigger="Tambah lantai"
              title="Tambah lantai"
              description="Lantai baru untuk properti yang dipilih."
            >
              <form action={createFloor} className="grid gap-4">
                <input type="hidden" name="propertyId" value={property.id} />
                <Field>
                  Nomor lantai
                  <Input
                    name="number"
                    type="number"
                    min={-5}
                    max={100}
                    defaultValue={floors.length + 1}
                    required
                  />
                </Field>
                <Field>
                  Nama lantai
                  <Input
                    name="name"
                    required
                    maxLength={60}
                    defaultValue={`Lantai ${floors.length + 1}`}
                  />
                </Field>
                <Button type="submit">Tambah lantai</Button>
              </form>
            </FormDialog>
          </>
        }
      />
      <ErrorNotice message={e} />
      <LinkTabs
        value={property.id}
        label="Pilih properti"
        items={properties.map((x) => ({ value: x.id, href: `/floors?p=${x.id}`, label: x.name }))}
      />

      {floors.length === 0 && <EmptyState>Belum ada lantai di properti ini.</EmptyState>}
      {floors.map((f) => (
        <Card key={f.id} aria-labelledby={`floor-${f.id}`}>
          <CardHeader>
            <CardTitle id={`floor-${f.id}`}>{f.name}</CardTitle>
            <CardDescription>
              {f.total === 0
                ? "Belum ada kamar di denah."
                : `${f.occupied} dari ${f.total} kamar terisi (${Math.round((f.occupied / f.total) * 100)}%).`}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FloorPlan
              // Muat ulang keadaan kanvas bila denah di server berubah.
              key={JSON.stringify([f.rooms, unplaced.map((r) => r.id)])}
              floorId={f.id}
              propertyId={property.id}
              rooms={[...f.rooms, ...unplaced]}
              save={saveLayout}
            />
            {f.total === 0 && (
              <div>
                <ConfirmForm
                  action={deleteFloor}
                  fields={{ id: f.id, propertyId: property.id }}
                  trigger="Hapus lantai"
                  title={`Hapus ${f.name}?`}
                  description="Lantai yang kosong akan dihapus dari denah."
                />
              </div>
            )}
          </CardContent>
        </Card>
      ))}
      {can(user.role, "property.manage") && rooms.length === 0 && (
        <div>
          <ConfirmForm
            action={deleteProperty}
            fields={{ id: property.id }}
            trigger={`Hapus properti ${property.name}`}
            title={`Hapus properti ${property.name}?`}
            description="Properti tanpa kamar akan dihapus beserta lantainya. Tindakan ini tidak bisa dibatalkan."
            size="default"
          />
        </div>
      )}
    </Page>
  );
}
