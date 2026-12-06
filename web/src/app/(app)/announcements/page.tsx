import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner } from "@/lib/ui";
import { createAnnouncement, deleteAnnouncement } from "../actions";

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const items = await trpc.announcements.list();
  const manage = can(user.role, "announcement.manage");
  return (
    <>
      <h1>Pengumuman dan aturan kos</h1>
      <ErrorBanner message={e} />
      {manage && (
        <form action={createAnnouncement} className="card grid">
          <label>
            Jenis
            <select name="kind">
              <option value="announcement">Pengumuman</option>
              <option value="rule">Aturan kos</option>
            </select>
          </label>
          <label>
            Judul
            <input name="title" required minLength={3} />
          </label>
          <label>
            Isi
            <textarea name="body" required rows={3} />
          </label>
          <label>
            <span>Sematkan</span>
            <input name="pinned" type="checkbox" />
          </label>
          <button type="submit">Terbitkan</button>
        </form>
      )}
      {items.length === 0 ? (
        <Empty>Belum ada pengumuman.</Empty>
      ) : (
        items.map((a) => (
          <article className="card" key={a.id}>
            <strong>{a.title}</strong> <Badge>{a.kind === "rule" ? "Aturan" : "Pengumuman"}</Badge>{" "}
            {a.pinned && <Badge tone="ok">Disematkan</Badge>}
            <p style={{ whiteSpace: "pre-wrap" }}>{a.body}</p>
            {manage && (
              <form action={deleteAnnouncement}>
                <input type="hidden" name="id" value={a.id} />
                <button className="secondary" type="submit">
                  Hapus
                </button>
              </form>
            )}
          </article>
        ))
      )}
    </>
  );
}
