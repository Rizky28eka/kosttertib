/** Teks antarmuka dipisah dari kode agar bisa diterjemahkan nanti. */
export const t = {
  appName: "KostTertib",
  login: {
    title: "Masuk",
    email: "Email",
    password: "Kata sandi",
    submit: "Masuk",
    failed: "Gagal masuk",
  },
  tabs: { invoices: "Tagihan", tickets: "Tiket", settings: "Pengaturan" },
  invoices: {
    empty: "Belum ada tagihan.",
    due: "Jatuh tempo",
    status: { unpaid: "Belum bayar", paid: "Lunas", cancelled: "Batal" } as Record<string, string>,
    retry: "Coba lagi",
  },
  tickets: {
    empty: "Belum ada tiket.",
    newTitle: "Laporkan keluhan",
    title: "Judul keluhan",
    description: "Uraian (opsional)",
    category: "Kategori",
    addPhoto: "Tambah foto",
    removePhoto: "Hapus foto",
    submit: "Kirim keluhan",
    sent: "Keluhan terkirim",
  },
  settings: {
    theme: "Tema",
    system: "Ikuti perangkat",
    light: "Terang",
    dark: "Gelap",
    logout: "Keluar",
  },
  common: { loading: "Memuat...", error: "Terjadi kesalahan" },
};
