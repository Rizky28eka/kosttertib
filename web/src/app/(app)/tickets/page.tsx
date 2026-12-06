import {
  can,
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABEL,
  TICKET_STATUS_LABEL,
  TICKET_TRANSITIONS,
} from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, Empty, ErrorBanner } from "@/lib/ui";
import { assignTicket, createTicket, setTicketStatus } from "../actions";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const tickets = await trpc.tickets.list();
  const assign = can(user.role, "ticket.assign");
  const techs = assign
    ? (await trpc.staff.list().catch(() => [])).filter((s) => s.role === "technician" && s.active)
    : [];
  return (
    <>
      <h1>Tiket keluhan dan perawatan</h1>
      <ErrorBanner message={e} />
      {can(user.role, "ticket.create") && (
        <form action={createTicket} className="card grid" encType="multipart/form-data">
          <label>
            Judul
            <input name="title" required minLength={3} maxLength={160} />
          </label>
          <label>
            Kategori
            <select name="category">
              {TICKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {TICKET_CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Uraian
            <textarea name="description" maxLength={2000} rows={2} />
          </label>
          <label>
            Foto (opsional)
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
          </label>
          <button type="submit">Kirim keluhan</button>
        </form>
      )}
      {tickets.length === 0 ? (
        <Empty>Belum ada tiket.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Judul</th>
                <th>Kategori</th>
                <th>Status</th>
                <th>Foto</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td>
                    <strong>{t.title}</strong>
                    <div className="muted">{t.description}</div>
                  </td>
                  <td>{TICKET_CATEGORY_LABEL[t.category]}</td>
                  <td>
                    <Badge
                      tone={t.status === "done" ? "ok" : t.status === "in_progress" ? "warn" : ""}
                    >
                      {TICKET_STATUS_LABEL[t.status]}
                    </Badge>
                    {t.assignedTo ? "" : <div className="muted">belum ditugaskan</div>}
                  </td>
                  <td>
                    {t.photoFileId ? (
                      <a href={`/api/files/${t.photoFileId}`} target="_blank" rel="noreferrer">
                        Lihat
                      </a>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      {assign && techs.length > 0 && t.status !== "done" && (
                        <form action={assignTicket} className="row-actions">
                          <input type="hidden" name="id" value={t.id} />
                          <select
                            name="technicianId"
                            aria-label="Teknisi"
                            defaultValue={t.assignedTo ?? ""}
                          >
                            {techs.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                          <button className="secondary" type="submit">
                            Tugaskan
                          </button>
                        </form>
                      )}
                      {can(user.role, "ticket.updateStatus") &&
                        TICKET_TRANSITIONS[t.status].map((s) => (
                          <form action={setTicketStatus} key={s}>
                            <input type="hidden" name="id" value={t.id} />
                            <input type="hidden" name="status" value={s} />
                            <button type="submit">
                              {s === "in_progress"
                                ? "Kerjakan"
                                : s === "done"
                                  ? "Selesai"
                                  : "Buka lagi"}
                            </button>
                          </form>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
