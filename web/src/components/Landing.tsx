import Link from "next/link";
import { FAQ, SITE, structuredData, toJsonLd } from "@/lib/site";
import { Photo, type PhotoName } from "./Photo";
import "./landing.css";

/** Penanda pada foto hero; menunjuk ke bagian halaman, bukan data kamar sungguhan. */
const SPOTS = [
  { label: "Status kamar", href: "#fitur", at: "spot-a" },
  { label: "Meter listrik dan air", href: "#fitur", at: "spot-b" },
  { label: "Keluhan berfoto", href: "#fitur", at: "spot-c" },
] as const;

const FLOW = [
  ["Data kamar", "Harga, fasilitas, denah"],
  ["Kontrak", "Masa sewa dan deposit"],
  ["Tagihan", "Terbit tiap awal bulan"],
  ["Pembayaran", "Bukti dicek lalu dikonfirmasi"],
] as const;

const FEATURES: {
  photo: PhotoName;
  alt: string;
  title: string;
  text: string;
  points: string[];
}[] = [
  {
    photo: "bunk",
    alt: "Kamar dengan ranjang susun di dekat jendela besar",
    title: "Kamar dan denah",
    text: "Lihat kamar mana yang kosong, terisi, atau sedang diperbaiki.",
    points: ["Beberapa properti", "Denah per lantai", "Harga dan fasilitas"],
  },
  {
    photo: "studio",
    alt: "Ruang hunian terang dengan meja makan dan kursi merah",
    title: "Tagihan dan keuangan",
    text: "Tagihan, denda, dan pengeluaran tercatat tanpa buku terpisah.",
    points: ["Meter listrik dan air", "Denda dan keringanan", "Laba per kamar"],
  },
  {
    photo: "building",
    alt: "Gedung hunian bertingkat dengan balkon",
    title: "Keluhan dan perawatan",
    text: "Penghuni melapor dengan foto, Anda menugaskan teknisi.",
    points: ["Foto kerusakan", "Status pengerjaan", "Pengumuman dan aturan"],
  },
];

/** Fakta tentang cara kerja aplikasi, bukan angka pemakaian. */
const FACTS = [
  ["4", "komponen tagihan: sewa, listrik, air, dan internet"],
  ["1", "tagihan per kamar per bulan, tidak pernah ganda"],
  ["5", "peran akses yang diperiksa di server"],
  ["01.00", "WIB tiap tanggal 1, tagihan baru dibuat otomatis"],
] as const;

const ROLES = [
  ["Pemilik", "Laporan, persetujuan keringanan, dan log perubahan"],
  ["Pengelola", "Kamar, kontrak, tagihan, dan pemeriksaan pembayaran"],
  ["Teknisi", "Keluhan yang ditugaskan kepadanya"],
  ["Penghuni", "Tagihan sendiri, bukti bayar, dan lapor keluhan"],
  ["Calon penghuni", "Kamar yang sedang kosong"],
] as const;

export function Landing() {
  return (
    <div className="lp">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData()) }}
      />
      <a className="lp-skip" href="#isi">
        Lewati ke isi
      </a>

      <header className="lp-hero">
        <Photo
          className="lp-hero-photo"
          name="hero"
          ratio={16 / 10}
          alt="Rumah dua lantai dengan jendela menyala di antara pepohonan saat senja"
          sizes="100vw"
          priority
        />
        <nav className="lp-nav lp-wrap" aria-label="Navigasi utama">
          <Link href="/" className="lp-logo">
            {SITE.name}
          </Link>
          <div className="lp-links">
            <a href="#fitur">Fitur</a>
            <a href="#peran">Peran</a>
            <a href="#tanya">Tanya jawab</a>
          </div>
          <Link href="/login" className="lp-login">
            Masuk
          </Link>
          <Link href="/register" className="lp-btn lp-nav-cta">
            Daftar
          </Link>
        </nav>
        <ul className="lp-spots">
          {SPOTS.map((s) => (
            <li key={s.label} className={s.at}>
              <a href={s.href}>{s.label}</a>
            </li>
          ))}
        </ul>
        <div className="lp-wrap lp-hero-copy">
          <h1>Urusan kos rapi, dari kamar sampai tagihan</h1>
          <div>
            <p>Satu tempat untuk kamar, penghuni, pembayaran, dan keluhan.</p>
            <Link href="/register" className="lp-btn">
              Daftarkan kos Anda
            </Link>
          </div>
        </div>
      </header>

      <main id="isi">
        <section className="lp-wrap lp-flow" aria-label="Alur bulanan">
          <ol>
            {FLOW.map(([title, text]) => (
              <li key={title}>
                <strong>{title}</strong>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-wrap lp-statement">
          <p>
            KostTertib mencatat <em className="a">siapa menempati kamar mana</em>, menerbitkan{" "}
            <em className="b">tagihan tiap bulan</em>, dan menyimpan setiap perubahan penting,
            sehingga Anda tidak perlu mencocokkan buku, chat, dan struk satu per satu.
          </p>
        </section>

        <section id="fitur" className="lp-wrap lp-section">
          <h2>Yang bisa Anda kelola</h2>
          <div className="lp-cards">
            {FEATURES.map((f) => (
              <article key={f.title} className="lp-card">
                <Photo name={f.photo} alt={f.alt} sizes="(min-width: 900px) 360px, 90vw" />
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                <ul>
                  {f.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="lp-wrap lp-section lp-split">
          <div className="lp-halves">
            <Photo
              name="lounge"
              ratio={1 / 2}
              alt="Ruang bersama dengan sofa, meja kayu, dan tanaman"
              sizes="(min-width: 900px) 260px, 45vw"
            />
            <Photo
              name="balconies"
              ratio={1 / 2}
              alt="Deretan balkon pada gedung hunian"
              sizes="(min-width: 900px) 260px, 45vw"
            />
          </div>
          <div>
            <h2>Pekerjaan bulanan yang berjalan sendiri</h2>
            <dl className="lp-facts">
              {FACTS.map(([value, label]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="peran" className="lp-wrap lp-section">
          <h2>Tiap orang melihat yang menjadi urusannya</h2>
          <ul className="lp-rows">
            {ROLES.map(([role, text]) => (
              <li key={role}>
                <h3>{role}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="tanya" className="lp-dark">
          <div className="lp-wrap lp-faq">
            <div>
              <h2>Tanya jawab</h2>
              {FAQ.map((f, i) => (
                <details key={f.q} name="faq" open={i === 0}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
            <Photo
              name="night"
              ratio={4 / 5}
              alt="Rumah kayu dengan lampu menyala pada malam hari"
              sizes="(min-width: 900px) 420px, 90vw"
            />
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-cta">
            <h2>Mulai dari satu kos, tambah properti kapan saja</h2>
            <Link href="/register" className="lp-btn">
              Daftarkan kos Anda
            </Link>
          </div>
          <div className="lp-meta">
            <span>
              Oleh Bolo Technology. Foto ilustrasi dari{" "}
              <a href="https://unsplash.com" rel="noreferrer">
                Unsplash
              </a>
              .
            </span>
            <span>
              <Link href="/status">Status layanan</Link>
              <Link href="/login">Masuk</Link>
            </span>
          </div>
          <p className="lp-wordmark" aria-hidden="true">
            {SITE.name}
          </p>
        </div>
      </footer>
    </div>
  );
}
