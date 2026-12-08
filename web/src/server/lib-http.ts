/** Hanya jalur di situs sendiri; selain itu ke ringkasan. */
export function safePath(next: string | null): string {
  // Browser memperlakukan `\` seperti `/`, dan membuang tab/baris baru.
  // eslint-disable-next-line no-control-regex -- karakter kontrol memang harus ditolak
  return next && /^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(next) ? next : "/dashboard";
}

/**
 * Benar bila permintaan pengubah data datang dari asal lain dengan mengandalkan cookie.
 * Subdomain lain pada domain yang sama dianggap "same-site", jadi SameSite saja tidak cukup.
 */
export function crossOrigin(req: Request): boolean {
  if (req.method === "GET" || req.method === "HEAD") return false;
  const origin = req.headers.get("origin");
  if (!origin || req.headers.get("authorization")) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
