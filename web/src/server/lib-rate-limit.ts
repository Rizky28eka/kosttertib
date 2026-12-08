/** Pembatas laju jendela tetap di memori; cukup untuk satu proses web. */
export function createRateLimiter({
  limit,
  windowMs,
  clock = Date.now,
}: {
  limit: number;
  windowMs: number;
  clock?: () => number;
}) {
  const hits = new Map<string, { start: number; count: number }>();
  return (key: string) => {
    const now = clock();
    // Buang jendela lama agar memori tidak tumbuh tanpa batas.
    if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
    const entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= limit;
  };
}

/** Alamat klien menurut proxy tepercaya (nilai terakhir ditambahkan nginx). */
export const clientKey = (headers: Headers) =>
  headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "lokal";
