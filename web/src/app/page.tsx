import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { Landing } from "@/components/Landing";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Pengunjung melihat halaman depan; pengguna yang sudah masuk langsung ke ringkasan. */
export default async function Home() {
  if (await currentUser()) redirect("/dashboard");
  return <Landing />;
}
