import { ROOM_STATUS_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { CopyButton } from "@/components/CopyButton";
import { saveListing, uploadRoomPhoto } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState, ErrorNotice } from "@/components/app/feedback";
import { Field } from "@/components/app/field";
import { Input } from "@/components/ui/input";
import { Page, PageHeader } from "@/components/app/page-header";

const suggest = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default async function ListingSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { trpc } = await api(["owner", "manager"]);
  const properties = await trpc.listing.settings();
  return (
    <Page>
      <PageHeader
        title="Halaman publik kamar kosong"
        description="Yang tampil hanya kamar kosong: nomor, tipe, harga, fasilitas, foto, dan nomor kontak."
      />
      <ErrorNotice message={e} />
      {properties.length === 0 && <EmptyState>Tambahkan properti lewat menu Kamar.</EmptyState>}
      {properties.map((p) => (
        <Card key={p.id}>
          <CardHeader>
            <CardTitle>{p.name}</CardTitle>
            {p.published && p.publicSlug && (
              <CardDescription className="flex flex-wrap items-center gap-2">
                <a
                  href={`/k/${p.publicSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-4"
                >
                  /k/{p.publicSlug}
                </a>
                <CopyButton path={`/k/${p.publicSlug}`} />
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="grid gap-6">
            <form action={saveListing} className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="propertyId" value={p.id} />
              <Field>
                Alamat halaman (/k/…)
                <Input name="slug" required defaultValue={p.publicSlug ?? suggest(p.name)} />
              </Field>
              <Field>
                Nomor WhatsApp yang ditampilkan
                <Input name="contactPhone" inputMode="tel" defaultValue={p.contactPhone} />
              </Field>
              <Field className="flex items-center gap-2 font-normal sm:col-span-2">
                <Checkbox name="published" defaultChecked={p.published} />
                Terbitkan halaman publik
              </Field>
              <Button type="submit" className="sm:col-span-2 sm:justify-self-start">
                Simpan
              </Button>
            </form>
            {p.rooms.length > 0 && (
              <div className="grid gap-4 border-t pt-4">
                <h3 className="m-0 text-sm font-semibold">Foto kamar</h3>
                {p.rooms.map((r) => (
                  <form
                    key={r.id}
                    action={uploadRoomPhoto}
                    className="grid items-end gap-3 sm:grid-cols-[1fr_auto]"
                    encType="multipart/form-data"
                  >
                    <input type="hidden" name="roomId" value={r.id} />
                    <Field>
                      <span>
                        Kamar {r.number} ({ROOM_STATUS_LABEL[r.status]})
                        {r.photoFileId && (
                          <>
                            {" "}
                            <a
                              href={`/api/files/${r.photoFileId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="font-normal text-primary underline underline-offset-4"
                            >
                              Lihat foto saat ini
                            </a>
                          </>
                        )}
                      </span>
                      <Input
                        name="photo"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required
                      />
                    </Field>
                    <Button variant="outline" type="submit">
                      Unggah
                    </Button>
                  </form>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </Page>
  );
}
