import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = {
  title: "Kata sandi baru",
  robots: { index: false, follow: false },
};

export default function ResetPage() {
  return (
    <AuthShell title="Buat kata sandi baru" intro="Semua sesi lama akan dikeluarkan.">
      <ResetForm />
      <p>
        <Link href="/forgot">Minta tautan baru</Link>
      </p>
    </AuthShell>
  );
}
