import { api } from "@/lib/session";
import { Empty } from "@/lib/ui";

export default async function AuditPage() {
  const { trpc } = await api(["owner"]);
  const logs = await trpc.audit.list({ limit: 100 });
  return (
    <>
      <h1>Log audit</h1>
      {logs.length === 0 ? (
        <Empty>Belum ada catatan.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Aksi</th>
                <th>Objek</th>
                <th>Sebelum</th>
                <th>Sesudah</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{l.at.toLocaleString("id-ID")}</td>
                  <td>{l.action}</td>
                  <td>{l.entity}</td>
                  <td>
                    <code>{l.before ? JSON.stringify(l.before).slice(0, 120) : "-"}</code>
                  </td>
                  <td>
                    <code>{l.after ? JSON.stringify(l.after).slice(0, 120) : "-"}</code>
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
