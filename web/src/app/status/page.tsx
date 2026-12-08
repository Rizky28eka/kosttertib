import type { Metadata } from "next";
import { getHealth, type Component, type State } from "@/server/services/health";
import { Badge } from "@/lib/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Status layanan", robots: { index: false } };

const NAME: Record<Component["name"], string> = {
  database: "Basis data",
  worker: "Proses terjadwal",
  whatsapp: "Pengingat WhatsApp",
  midtrans: "Pembayaran daring",
};
const LABEL: Record<State, string> = {
  operational: "Normal",
  degraded: "Terganggu",
  down: "Tidak tersedia",
};
const TONE = { operational: "ok", degraded: "warn", down: "bad" } as const;

export default async function StatusPage() {
  const health = await getHealth();
  const checked = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Jakarta",
  }).format(new Date(health.checkedAt));
  return (
    <main>
      <h1>Status layanan KostTertib</h1>
      <p className="card">
        Keseluruhan: <Badge tone={TONE[health.status]}>{LABEL[health.status]}</Badge>
      </p>
      <ul className="card">
        {health.components.map((c) => (
          <li key={c.name}>
            {NAME[c.name]}: <Badge tone={TONE[c.state]}>{LABEL[c.state]}</Badge>
          </li>
        ))}
      </ul>
      <p className="muted">Diperiksa {checked} WIB.</p>
    </main>
  );
}
