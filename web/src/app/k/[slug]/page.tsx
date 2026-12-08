import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/server/db/client";
import { getListing } from "@/server/services/listing";
import { rp } from "@/lib/ui";

export const dynamic = "force-dynamic";

const load = cache((slug: string) => getListing(getDb(), slug));
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const listing = await load(slug);
  if (!listing) return { title: "Tidak ditemukan", robots: { index: false } };
  const n = listing.rooms.length;
  const cheapest = Math.min(...listing.rooms.map((r) => r.priceMonthly));
  const title = `Kamar kos kosong di ${listing.name}`;
  const description = n
    ? `${n} kamar tersedia mulai ${rp(cheapest)} per bulan. ${listing.address}`.slice(0, 160)
    : `Saat ini belum ada kamar kosong di ${listing.name}.`;
  const photo = listing.rooms.find((r) => r.hasPhoto);
  return {
    title,
    description,
    alternates: { canonical: `/k/${slug}` },
    openGraph: {
      title,
      description,
      url: `/k/${slug}`,
      images: [photo ? `/api/public/photo/${photo.id}` : "/opengraph-image"],
    },
  };
}

export default async function ListingPage({ params }: Props) {
  const { slug } = await params;
  const listing = await load(slug);
  if (!listing) notFound();
  const phone = listing.contactPhone.replace(/\D/g, "").replace(/^0/, "62");
  return (
    <main>
      <h1>{listing.name}</h1>
      {listing.address && <p className="muted">{listing.address}</p>}
      {phone && (
        <p>
          <a className="btn" href={`https://wa.me/${phone}`} rel="noreferrer">
            Tanya lewat WhatsApp
          </a>
        </p>
      )}
      <h2>Kamar kosong</h2>
      {listing.rooms.length === 0 && (
        <p>
          Belum ada kamar kosong.{" "}
          <Link href={`/join?kos=${listing.joinCode}`}>Daftar untuk masuk daftar tunggu</Link>.
        </p>
      )}
      <div className="listing">
        {listing.rooms.map((r) => (
          <article key={r.id} className="card">
            {r.hasPhoto && <img src={`/api/public/photo/${r.id}`} alt={`Foto kamar ${r.number}`} />}
            <h3>
              Kamar {r.number}, {r.type}
            </h3>
            <p>
              <strong>{rp(r.priceMonthly)}</strong> per bulan
            </p>
            {r.facilities.length > 0 && <p className="muted">{r.facilities.join(", ")}</p>}
            <Link className="btn" href={`/join?kos=${listing.joinCode}`}>
              Pesan kamar ini
            </Link>
          </article>
        ))}
      </div>
      <p className="muted">
        Dikelola dengan <Link href="/">KostTertib</Link>.
      </p>
    </main>
  );
}
