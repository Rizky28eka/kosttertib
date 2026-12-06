/** Penanda "perkenalan sudah dilihat". Murni (penyimpanan disuntik) agar bisa diuji. */
export interface FlagStorage {
  get(): Promise<string | null>;
  set(v: string): Promise<void>;
  clear(): Promise<void>;
}

export function createOnboardingStore(storage: FlagStorage) {
  return {
    async seen(): Promise<boolean> {
      try {
        return (await storage.get()) === "1";
      } catch {
        return false;
      }
    },
    async markSeen() {
      await storage.set("1");
    },
    /** Dipakai tombol "Lihat perkenalan lagi" di Pengaturan. */
    async reset() {
      await storage.clear();
    },
  };
}
