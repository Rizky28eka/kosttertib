import { api } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/feedback";
import { Page, PageHeader } from "@/components/app/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AuditPage() {
  const { trpc } = await api(["owner"]);
  const logs = await trpc.audit.list({ limit: 100 });
  return (
    <Page>
      <PageHeader
        title="Log audit"
        description="Catatan perubahan data yang tidak bisa diubah atau dihapus."
      />
      {logs.length === 0 ? (
        <EmptyState>Belum ada catatan.</EmptyState>
      ) : (
        <Card className="py-2">
          <CardContent className="px-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Aksi</TableHead>
                  <TableHead>Objek</TableHead>
                  <TableHead>Sebelum</TableHead>
                  <TableHead>Sesudah</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.at.toLocaleString("id-ID")}</TableCell>
                    <TableCell>{l.action}</TableCell>
                    <TableCell>{l.entity}</TableCell>
                    <TableCell className="max-w-xs min-w-64 whitespace-normal">
                      <code className="font-mono text-xs break-all whitespace-normal">
                        {l.before ? JSON.stringify(l.before).slice(0, 120) : "-"}
                      </code>
                    </TableCell>
                    <TableCell className="max-w-xs min-w-64 whitespace-normal">
                      <code className="font-mono text-xs break-all whitespace-normal">
                        {l.after ? JSON.stringify(l.after).slice(0, 120) : "-"}
                      </code>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Page>
  );
}
