export type FetchFn = typeof fetch;

export type RetryOptions = { timeoutMs?: number; retries?: number; backoffMs?: number };

/** fetch dengan batas waktu dan percobaan ulang berjeda bertambah untuk galat jaringan dan 5xx/429. */
export async function fetchWithRetry(
  fetchFn: FetchFn,
  url: string,
  init: RequestInit,
  { timeoutMs = 8000, retries = 2, backoffMs = 300 }: RetryOptions = {},
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, { ...init, signal: ctl.signal });
      if (res.status < 500 && res.status !== 429) return res;
      lastError = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastError = e;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, backoffMs * 2 ** attempt));
  }
  throw lastError instanceof Error ? lastError : new Error("Permintaan gagal");
}
