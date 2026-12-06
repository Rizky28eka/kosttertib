import { describe, expect, it } from "vitest";
import { isPublicSegment, resolveLaunchRoute, type Route } from "../auth/launch";
import { createSessionManager, type TokenStorage, type Tokens } from "../auth/session";
import { createOnboardingStore, type FlagStorage } from "./store";

const NOW = 1_800_000_000_000;
const tokens: Tokens = {
  accessToken: "a",
  refreshToken: "r",
  accessExpiresAt: new Date(NOW + 900_000).toISOString(),
  refreshExpiresAt: new Date(NOW + 86_400_000).toISOString(),
};

// "Perangkat" bersama: penyimpanan bertahan antar pembukaan aplikasi.
function device() {
  let flag: string | null = null;
  let tok: Tokens | null = null;
  const flagStorage: FlagStorage = {
    get: async () => flag,
    set: async (v) => void (flag = v),
    clear: async () => void (flag = null),
  };
  const tokenStorage: TokenStorage = {
    get: async () => tok,
    set: async (t) => void (tok = t),
    clear: async () => void (tok = null),
  };
  /** Satu pembukaan aplikasi; mengembalikan urutan layar yang pernah tampil. */
  async function launch() {
    const store = createOnboardingStore(flagStorage);
    const sm = createSessionManager(
      tokenStorage,
      async () => tokens,
      () => NOW,
    );
    const shown: Route[] = [
      resolveLaunchRoute({ ready: false, signedIn: false, onboardingSeen: false }),
    ];
    const [signedIn, seen] = await Promise.all([sm.restore(), store.seen()]);
    shown.push(resolveLaunchRoute({ ready: true, signedIn, onboardingSeen: seen }));
    return { shown, store, sm };
  }
  return { launch };
}

describe("alur splash - perkenalan - masuk - beranda (T3.1a/b)", () => {
  it("pembukaan pertama: splash, perkenalan, masuk, beranda; pembukaan berikutnya tanpa perkenalan", async () => {
    const d = device();

    const first = await d.launch();
    expect(first.shown).toEqual(["splash", "onboarding"]);
    await first.store.markSeen(); // Lewati atau Mulai
    expect(await first.store.seen()).toBe(true);
    await first.sm.signIn(tokens); // berhasil masuk -> beranda

    // Buka lagi dengan sesi: langsung beranda, tidak ada kilatan layar masuk atau perkenalan.
    const second = await d.launch();
    expect(second.shown).toEqual(["splash", "home"]);
    expect(second.shown).not.toContain("login");
    expect(second.shown).not.toContain("onboarding");

    // Keluar lalu buka lagi: layar masuk, perkenalan tidak muncul lagi.
    await second.sm.signOut();
    const third = await d.launch();
    expect(third.shown).toEqual(["splash", "login"]);
  });

  it("perkenalan hanya sekali, tetapi bisa dibuka lagi setelah direset dari Pengaturan", async () => {
    const d = device();
    const a = await d.launch();
    await a.store.markSeen();
    expect((await d.launch()).shown.at(-1)).toBe("login");
    await a.store.reset();
    expect((await d.launch()).shown.at(-1)).toBe("onboarding");
  });

  it("selama belum siap tetap di splash", () => {
    expect(resolveLaunchRoute({ ready: false, signedIn: true, onboardingSeen: true })).toBe(
      "splash",
    );
  });

  it("rute tanpa sesi yang diizinkan", () => {
    expect(["login", "onboarding", "lupa-sandi"].every(isPublicSegment)).toBe(true);
    expect(isPublicSegment("(tabs)")).toBe(false);
  });
});
