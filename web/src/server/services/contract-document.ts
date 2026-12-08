import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { formatRupiah } from "@kosttertib/shared";

export const TEMPLATE_VERSION = "2026-12.1";

export type ContractData = {
  orgName: string;
  propertyName: string;
  propertyAddress: string;
  roomNumber: string;
  tenantName: string;
  startDate: string;
  endDate: string;
  dueDay: number;
  rent: number;
  electricity: number;
  water: number;
  internet: number;
  deposit: number;
  lateFeePerDay: number;
  lateFeeCap: number;
  autoRenew: boolean;
  termMonths: number;
  renewalNoticeDays: number;
};

/** Templat perjanjian sewa. Ubah TEMPLATE_VERSION setiap kali isinya berubah. */
export function renderContract(d: ContractData): string {
  const money = formatRupiah;
  const lateFee =
    d.lateFeePerDay > 0
      ? `Keterlambatan dikenai denda ${money(d.lateFeePerDay)} per hari${d.lateFeeCap > 0 ? `, paling banyak ${money(d.lateFeeCap)} per tagihan` : ""}.`
      : "Keterlambatan tidak dikenai denda.";
  const renewal = d.autoRenew
    ? `Perjanjian diperpanjang otomatis selama ${d.termMonths} bulan dengan harga yang sama, kecuali Penyewa mengajukan berhenti lewat aplikasi atau Pengelola memberi tahu secara tertulis paling lambat ${d.renewalNoticeDays} hari sebelum masa sewa berakhir.`
    : "Perjanjian berakhir pada tanggal akhir masa sewa dan tidak diperpanjang otomatis.";

  const articles: [string, string[]][] = [
    [
      "Para pihak",
      [
        `Pengelola: ${d.orgName}.`,
        `Penyewa: ${d.tenantName}.`,
        "Keduanya menyatakan cakap untuk membuat perjanjian ini.",
      ],
    ],
    [
      "Objek sewa",
      [
        `Kamar ${d.roomNumber} di ${d.propertyName}${d.propertyAddress ? `, ${d.propertyAddress}` : ""}.`,
        "Kamar dipakai sebagai tempat tinggal Penyewa dan tidak boleh dialihkan atau disewakan kembali tanpa izin tertulis Pengelola.",
      ],
    ],
    ["Masa sewa", [`Mulai ${d.startDate} sampai dengan ${d.endDate}.`]],
    [
      "Biaya dan pembayaran",
      [
        `Sewa per bulan: ${money(d.rent)}.`,
        `Listrik: ${money(d.electricity)}; air: ${money(d.water)}; internet: ${money(d.internet)} per bulan. Bila angka meter dicatat, listrik dan air dihitung dari pemakaian sesuai tarif yang berlaku.`,
        `Tagihan terbit tiap bulan dan jatuh tempo tanggal ${d.dueDay}.`,
        lateFee,
        "Pembayaran dianggap sah setelah dikonfirmasi Pengelola.",
      ],
    ],
    [
      "Uang muka dan deposit",
      [
        "Uang muka pemesanan yang sudah diterima hangus bila pemesanan dibatalkan oleh calon penghuni, dan dikembalikan bila dibatalkan oleh Pengelola.",
        `Deposit: ${money(d.deposit)}, ditahan Pengelola sebagai jaminan.`,
        "Deposit dikembalikan setelah masa sewa berakhir dikurangi biaya kerusakan atau barang hilang yang belum ada saat serah terima masuk.",
        "Potongan dicatat pada serah terima keluar untuk disetujui Penyewa. Bila Penyewa tidak menyetujui, pemilik dapat memberlakukannya dengan alasan tertulis yang dapat dilihat Penyewa, tanpa menghilangkan hak Penyewa untuk mengajukan keberatan.",
      ],
    ],
    [
      "Hak dan kewajiban",
      [
        "Pengelola menyediakan kamar yang layak huni dan menindaklanjuti laporan kerusakan yang bukan akibat kelalaian Penyewa.",
        "Penyewa menjaga kebersihan, keamanan, dan ketertiban, serta mematuhi aturan kos yang diumumkan lewat aplikasi.",
        "Perubahan bangunan atau instalasi memerlukan izin tertulis Pengelola.",
        "Pengelola memasuki kamar hanya dengan persetujuan Penyewa, kecuali keadaan darurat.",
      ],
    ],
    [
      "Larangan",
      [
        "Penyewa dilarang melakukan kegiatan yang melanggar hukum, menyimpan barang berbahaya, atau mengganggu penghuni lain.",
      ],
    ],
    [
      "Perpanjangan dan pengakhiran",
      [
        renewal,
        "Pelanggaran berat atau tunggakan lebih dari satu bulan memberi Pengelola hak mengakhiri perjanjian setelah pemberitahuan tertulis dan kesempatan memperbaiki selama 7 hari.",
        "Saat berakhir, Penyewa mengosongkan kamar, mengembalikan kunci, dan melakukan serah terima keluar.",
      ],
    ],
    [
      "Data pribadi",
      [
        "Data Penyewa dipakai untuk mengelola sewa ini dan diperlakukan sesuai peraturan pelindungan data pribadi yang berlaku di Indonesia.",
      ],
    ],
    [
      "Penyelesaian perselisihan",
      [
        "Perselisihan diselesaikan dengan musyawarah. Bila tidak tercapai, diselesaikan sesuai hukum Republik Indonesia di pengadilan negeri tempat objek sewa berada.",
      ],
    ],
    [
      "Persetujuan elektronik",
      [
        "Penyewa menyetujui perjanjian ini di aplikasi dengan menuliskan nama lengkap dan memasukkan kata sandi akunnya. Isi dikunci dengan sidik digital (SHA-256). Ini bukan tanda tangan elektronik tersertifikasi.",
        "Perubahan harga atau masa sewa dibuat dalam perjanjian baru.",
      ],
    ],
  ];

  return [
    "PERJANJIAN SEWA KAMAR",
    `Versi templat ${TEMPLATE_VERSION}`,
    ...articles.flatMap(([title, lines], i) => [
      "",
      `Pasal ${i + 1}. ${title}`,
      ...lines.map((line, n) => (lines.length > 1 ? `${n + 1}. ${line}` : line)),
    ]),
  ].join("\n");
}

export const documentHash = (text: string) => createHash("sha256").update(text).digest("hex");

const DAY = 86_400_000;
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

const addDays = (iso: string, n: number) =>
  new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);

/** Tambah bulan pada tanggal 1 sesudah akhir masa, lalu mundur sehari; akhir bulan tetap benar. */
export function addMonthsToEnd(endDate: string, months: number) {
  const next = new Date(`${addDays(endDate, 1)}T00:00:00Z`);
  const day = next.getUTCDate();
  const target = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + months, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return addDays(target.toISOString().slice(0, 10), -1);
}

/** Lama masa sewa dalam bulan (dibulatkan), minimal satu. */
export const termInMonths = (start: string, end: string) =>
  Math.max(1, Math.round((daysBetween(start, end) + 1) / 30.4375));

/** PDF dari teks beku ditambah catatan persetujuan. */
export async function renderPdf(text: string, footer: string[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const size = 10;
  const width = 595 - 2 * 56;
  // Huruf standar PDF hanya mengenal WinAnsi; karakter lain diganti.
  const clean = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, (c) => (c === " " ? " " : "?"));
  let page = pdf.addPage([595, 842]);
  let y = 842 - 56;
  const write = (line: string) => {
    if (y < 56) {
      page = pdf.addPage([595, 842]);
      y = 842 - 56;
    }
    page.drawText(line, { x: 56, y, size, font });
    y -= size * 1.5;
  };
  for (const paragraph of [...text.split("\n"), "", ...footer]) {
    let line = "";
    for (const word of clean(paragraph).split(" ")) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(candidate, size) > width) {
        write(line);
        line = word;
      } else line = candidate;
    }
    write(line);
  }
  return pdf.save();
}
