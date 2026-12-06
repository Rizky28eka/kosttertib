import { ROLE_LABEL } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Badge, ErrorBanner } from "@/lib/ui";
import { createStaff, deactivateStaff } from "../actions";

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api(["owner"]);
  const staff = await trpc.staff.list();
  return (
    <>
      <h1>Staf dan akun</h1>
      <ErrorBanner message={e} />
      <form action={createStaff} className="card grid">
        <label>
          Nama
          <input name="name" required minLength={2} />
        </label>
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Kata sandi awal
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        <label>
          Peran
          <select name="role">
            <option value="manager">Pengelola</option>
            <option value="technician">Teknisi</option>
          </select>
        </label>
        <button type="submit">Tambah staf</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Peran</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.email}</td>
                <td>{ROLE_LABEL[s.role]}</td>
                <td>
                  <Badge tone={s.active ? "ok" : "bad"}>{s.active ? "Aktif" : "Nonaktif"}</Badge>
                </td>
                <td>
                  {s.active && s.id !== user.id && (
                    <form action={deactivateStaff}>
                      <input type="hidden" name="id" value={s.id} />
                      <button className="danger" type="submit">
                        Cabut akses
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
