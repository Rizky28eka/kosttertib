import { can } from "@kosttertib/shared";
import { api } from "@/lib/session";
import { Empty, ErrorBanner } from "@/lib/ui";
import { createTenant } from "../actions";

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string }>;
}) {
  const { e } = await searchParams;
  const { user, trpc } = await api();
  const tenants = await trpc.tenants.list();
  return (
    <>
      <h1>Penghuni</h1>
      <ErrorBanner message={e} />
      {can(user.role, "tenant.manage") && (
        <form action={createTenant} className="card grid">
          <label>
            Nama
            <input name="name" required minLength={2} />
          </label>
          <label>
            Telepon
            <input name="phone" />
          </label>
          <label>
            Email akun (opsional)
            <input name="email" type="email" />
          </label>
          <label>
            Kata sandi awal
            <input name="password" type="password" minLength={8} autoComplete="new-password" />
          </label>
          <button type="submit">Tambah penghuni</button>
        </form>
      )}
      {tenants.length === 0 ? (
        <Empty>Belum ada penghuni.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Telepon</th>
                <th>Akun masuk</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.phone || "-"}</td>
                  <td>{t.userId ? "Ada" : "Tidak ada"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
