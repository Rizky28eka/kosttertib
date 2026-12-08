/** Identitas situs dan konten SEO. Alamat publik, bukan rahasia. */
export const SITE = {
  name: "KostTertib",
  url: "https://kosttertib.hellobolo.id",
  title: "KostTertib: aplikasi manajemen kos untuk pemilik",
  description:
    "Kelola kamar, penghuni, kontrak, tagihan bulanan, pembayaran, dan keluhan kos dalam satu aplikasi web untuk pemilik dan pengelola kos.",
  keywords: [
    "aplikasi manajemen kos",
    "aplikasi kos",
    "sistem informasi kos",
    "tagihan kos otomatis",
    "pencatatan penghuni kos",
    "kelola kontrakan",
  ],
  themeColor: "#14251b",
};

export const FAQ = [
  {
    q: "Untuk siapa KostTertib?",
    a: "Untuk pemilik dan pengelola kos atau kontrakan. Teknisi dan penghuni punya akses sesuai perannya.",
  },
  {
    q: "Bagaimana tagihan bulanan dibuat?",
    a: "Tagihan sewa, listrik, air, dan internet dibuat otomatis tiap awal bulan dari data kontrak. Bila meter dicatat, listrik dan air dihitung dari selisih pemakaian.",
  },
  {
    q: "Bagaimana penghuni membayar?",
    a: "Penghuni membayar seperti biasa lalu mengunggah bukti transfer. Pengelola memeriksa dan mengonfirmasi. Pembayaran QRIS otomatis belum tersedia.",
  },
  {
    q: "Apakah bisa dipakai di ponsel?",
    a: "Bisa, lewat browser ponsel. Aplikasi Android dan iOS belum dirilis.",
  },
  {
    q: "Siapa yang bisa melihat data kos saya?",
    a: "Hanya akun di organisasi Anda, dan tiap peran dibatasi oleh server. Perubahan penting dicatat di log audit.",
  },
];

export function structuredData() {
  const org = { "@id": `${SITE.url}/#org` };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        ...org,
        name: SITE.name,
        url: SITE.url,
        logo: `${SITE.url}/icon.svg`,
      },
      { "@type": "WebSite", name: SITE.name, url: SITE.url, inLanguage: "id-ID", publisher: org },
      {
        "@type": "SoftwareApplication",
        name: SITE.name,
        description: SITE.description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: SITE.url,
        publisher: org,
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

/** Serialisasi aman untuk disisipkan di dalam <script>. */
export const toJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
