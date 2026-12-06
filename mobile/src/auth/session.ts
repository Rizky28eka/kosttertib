/** Manajer sesi murni (tanpa React Native) agar bisa diuji: simpan, pulihkan, putar token, keluar. */
export type Tokens = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
};

export interface TokenStorage {
  get(): Promise<Tokens | null>;
  set(t: Tokens): Promise<void>;
  clear(): Promise<void>;
}

export type RefreshFn = (refreshToken: string) => Promise<Tokens>;

export function createSessionManager(
  storage: TokenStorage,
  refresh: RefreshFn,
  now: () => number = Date.now,
) {
  let cached: Tokens | null | undefined;
  let inflight: Promise<string | null> | null = null;

  async function load() {
    if (cached === undefined) cached = await storage.get();
    return cached;
  }

  return {
    /** Dipanggil saat aplikasi dibuka: ada sesi tersimpan yang belum kedaluwarsa? */
    async restore(): Promise<boolean> {
      const t = await load();
      return !!t && new Date(t.refreshExpiresAt).getTime() > now();
    },
    async signIn(t: Tokens) {
      cached = t;
      await storage.set(t);
    },
    async signOut() {
      cached = null;
      await storage.clear();
    },
    /** Token akses yang masih berlaku; memutar token bila perlu. Null bila harus masuk lagi. */
    async accessToken(): Promise<string | null> {
      const t = await load();
      if (!t) return null;
      if (new Date(t.accessExpiresAt).getTime() - 10_000 > now()) return t.accessToken;
      return this.refresh();
    },
    /** Satu pembaruan pada satu waktu, walau banyak permintaan gagal bersamaan. */
    async refresh(): Promise<string | null> {
      inflight ??= (async () => {
        const t = await load();
        if (!t || new Date(t.refreshExpiresAt).getTime() <= now()) {
          await this.signOut();
          return null;
        }
        try {
          const next = await refresh(t.refreshToken);
          await this.signIn(next);
          return next.accessToken;
        } catch {
          await this.signOut();
          return null;
        }
      })().finally(() => {
        inflight = null;
      });
      return inflight;
    },
  };
}
