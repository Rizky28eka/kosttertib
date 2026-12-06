import { describe, expect, it, vi } from "vitest";
import { createSessionManager, type TokenStorage, type Tokens } from "./session";

const iso = (ms: number) => new Date(ms).toISOString();
const mk = (accessIn: number, refreshIn: number, label = "a"): Tokens => ({
  accessToken: `acc-${label}`,
  refreshToken: `ref-${label}`,
  accessExpiresAt: iso(NOW + accessIn),
  refreshExpiresAt: iso(NOW + refreshIn),
});
const NOW = 1_800_000_000_000;

function memory(initial: Tokens | null = null): TokenStorage & { value: Tokens | null } {
  const s = {
    value: initial,
    get: async () => s.value,
    set: async (t: Tokens) => void (s.value = t),
    clear: async () => void (s.value = null),
  };
  return s;
}

describe("sesi mobile (T3.1)", () => {
  it("sesi tersimpan dipulihkan saat aplikasi dibuka kembali", async () => {
    const storage = memory();
    const first = createSessionManager(
      storage,
      async () => mk(1, 1),
      () => NOW,
    );
    await first.signIn(mk(900_000, 86_400_000));
    // "Menutup lalu membuka aplikasi": manajer baru memakai penyimpanan yang sama.
    const second = createSessionManager(
      storage,
      async () => mk(1, 1),
      () => NOW,
    );
    expect(await second.restore()).toBe(true);
    expect(await second.accessToken()).toBe("acc-a");
  });

  it("keluar menghapus sesi; tidak dipulihkan lagi", async () => {
    const storage = memory(mk(900_000, 86_400_000));
    const m = createSessionManager(
      storage,
      async () => mk(1, 1),
      () => NOW,
    );
    expect(await m.restore()).toBe(true);
    await m.signOut();
    expect(storage.value).toBeNull();
    expect(
      await createSessionManager(
        storage,
        async () => mk(1, 1),
        () => NOW,
      ).restore(),
    ).toBe(false);
  });

  it("refresh token kedaluwarsa: tidak dipulihkan", async () => {
    const m = createSessionManager(
      memory(mk(-1000, -1000)),
      async () => mk(1, 1),
      () => NOW,
    );
    expect(await m.restore()).toBe(false);
  });

  it("token akses habis: memutar token sekali walau banyak permintaan bersamaan, lalu menyimpannya", async () => {
    const storage = memory(mk(-1000, 86_400_000, "lama"));
    const refresh = vi.fn(async () => mk(900_000, 86_400_000, "baru"));
    const m = createSessionManager(storage, refresh, () => NOW);
    const tokens = await Promise.all([m.accessToken(), m.accessToken(), m.accessToken()]);
    expect(tokens).toEqual(["acc-baru", "acc-baru", "acc-baru"]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith("ref-lama");
    expect(storage.value?.refreshToken).toBe("ref-baru");
  });

  it("pembaruan gagal: sesi dihapus dan pengguna harus masuk lagi", async () => {
    const storage = memory(mk(-1000, 86_400_000));
    const m = createSessionManager(
      storage,
      async () => {
        throw new Error("ditolak");
      },
      () => NOW,
    );
    expect(await m.accessToken()).toBeNull();
    expect(storage.value).toBeNull();
  });
});
