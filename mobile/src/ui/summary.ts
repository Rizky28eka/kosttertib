export function summarizeInvoices(rows: { status: string; total: number; dueDate: string }[]) {
  const unpaid = rows.filter((r) => r.status === "unpaid");
  return {
    count: unpaid.length,
    total: unpaid.reduce((n, r) => n + r.total, 0),
    nextDue: unpaid.map((r) => r.dueDate).sort()[0] ?? null,
  };
}

// Dirakit sendiri: dukungan Intl di Hermes berbeda antar platform.
const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function longDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export const monthLabel = (period: string) => {
  const [y, m] = period.split("-").map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
};

export function greeting(hour: number) {
  if (hour >= 5 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";
