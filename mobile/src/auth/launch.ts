/** Menentukan layar setelah pembukaan aplikasi. Selama belum siap tetap di splash (tanpa kilatan layar masuk). */
export type LaunchState = { ready: boolean; signedIn: boolean; onboardingSeen: boolean };
export type Route = "splash" | "onboarding" | "login" | "home";

export function resolveLaunchRoute(s: LaunchState): Route {
  if (!s.ready) return "splash";
  if (s.signedIn) return "home";
  return s.onboardingSeen ? "login" : "onboarding";
}

/** Rute yang boleh dibuka tanpa sesi. */
export function isPublicSegment(seg: string | undefined): boolean {
  return (
    seg === "login" ||
    seg === "onboarding" ||
    seg === "lupa-sandi" ||
    seg === "kode-kamar" ||
    seg === "otp"
  );
}
