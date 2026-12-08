import { ROOM_STATUS_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Empty, ErrorBanner } from "@/lib/ui";
import { CopyButton } from "@/components/CopyButton";
import { saveListing, uploadRoomPhoto } from "./actions";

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
    <>
      <h1>Halaman publik kamar kosong</h1>
      <p className="muted">
        Yang tampil hanya kamar kosong: nomor, tipe, harga, fasilitas, foto, dan nomor kontak.
      </p>
      <ErrorBanner message={e} />
      {properties.length === 0 && <Empty>Tambahkan properti lewat menu Kamar.</Empty>}
      {properties.map((p) => (
        <section key={p.id} className="card">
          <h2>{p.name}</h2>
          <form action={saveListing} className="grid">
            <input type="hidden" name="propertyId" value={p.id} />
            <label>
              Alamat halaman (/k/…)
              <input name="slug" required defaultValue={p.publicSlug ?? suggest(p.name)} />
            </label>
            <label>
              Nomor WhatsApp yang ditampilkan
              <input name="contactPhone" inputMode="tel" defaultValue={p.contactPhone} />
            </label>
            <label>
              Terbitkan
              <input name="published" type="checkbox" defaultChecked={p.published} />
            </label>
            <button type="submit">Simpan</button>
          </form>
          {p.published && p.publicSlug && (
            <p>
              <a href={`/k/${p.publicSlug}`} target="_blank" rel="noreferrer">
                /k/{p.publicSlug}
              </a>{" "}
              <CopyButton path={`/k/${p.publicSlug}`} />
            </p>
          )}
          {p.rooms.map((r) => (
            <form
              key={r.id}
              action={uploadRoomPhoto}
              className="grid"
              encType="multipart/form-data"
            >
              <input type="hidden" name="roomId" value={r.id} />
              <label>
                Foto kamar {r.number} ({ROOM_STATUS_LABEL[r.status]})
                {r.photoFileId && (
                  <a href={`/api/files/${r.photoFileId}`} target="_blank" rel="noreferrer">
                    Lihat foto saat ini
                  </a>
                )}
                <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
              </label>
              <button type="submit" className="secondary">
                Unggah
              </button>
            </form>
          ))}
        </section>
      ))}
    </>
  );
}
