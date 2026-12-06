/** Aturan sama dengan passwordSchema di server (min 8, huruf, angka); server tetap yang memutuskan. */
export type Strength = 0 | 1 | 2 | 3;

export function passwordStrength(pw: string): Strength {
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return pw.length === 0 ? 0 : 1;
  let score = 2;
  if (pw.length >= 12 && /[^A-Za-z0-9]/.test(pw) && /[a-z]/.test(pw) && /[A-Z]/.test(pw)) score = 3;
  return score as Strength;
}

export function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function isValidPassword(pw: string): boolean {
  return pw.length >= 8 && pw.length <= 128 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

/** Galat masuk yang sama untuk semua kegagalan kredensial: tidak membocorkan apakah akun ada. */
export function loginErrorKind(e: unknown): "network" | "rate" | "credentials" {
  const m = ((e as { message?: string })?.message ?? "").toLowerCase();
  const code = (e as { data?: { code?: string } })?.data?.code;
  if (code === "TOO_MANY_REQUESTS" || /terlalu banyak|too many/.test(m)) return "rate";
  if (!m || /network|fetch|failed to|koneksi/.test(m)) return "network";
  return "credentials";
}
