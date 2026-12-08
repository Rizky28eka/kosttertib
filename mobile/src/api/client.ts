import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
// Hanya tipe dari server: klien mendapat tipe langsung dari rute tRPC, bukan ditulis tangan.
import type { AppRouter } from "../../../web/src/server/trpc/app";
import { API_URL } from "../config";
import { createSessionManager, type Tokens } from "../auth/session";
import { secureTokenStorage } from "../auth/storage";

const publicClient = createTRPCClient<AppRouter>({
  links: [httpBatchLink({ url: `${API_URL}/api/trpc`, transformer: superjson })],
});

function toStrings(t: {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  refreshExpiresAt: Date;
}): Tokens {
  return {
    accessToken: t.accessToken,
    refreshToken: t.refreshToken,
    accessExpiresAt: t.accessExpiresAt.toISOString(),
    refreshExpiresAt: t.refreshExpiresAt.toISOString(),
  };
}

export const session = createSessionManager(secureTokenStorage, async (refreshToken) =>
  toStrings(await publicClient.auth.refresh.mutate({ refreshToken })),
);

/** fetch yang menyisipkan token dan sekali mencoba ulang setelah memutar token saat 401. */
async function authedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const withToken = (token: string | null) => {
    const headers = new Headers(init?.headers);
    if (token) headers.set("authorization", `Bearer ${token}`);
    return fetch(input, { ...init, headers });
  };
  const res = await withToken(await session.accessToken());
  if (res.status !== 401) return res;
  const fresh = await session.refresh();
  return fresh ? withToken(fresh) : res;
}

export const api = createTRPCClient<AppRouter>({
  links: [
    httpBatchLink({ url: `${API_URL}/api/trpc`, transformer: superjson, fetch: authedFetch }),
  ],
});

export async function signIn(email: string, password: string) {
  const r = await publicClient.auth.login.mutate({ email, password });
  await session.signIn(toStrings(r.tokens));
  return r.user;
}

export async function socialSignIn(input: {
  provider: "apple" | "google";
  idToken: string;
  nonce: string;
  orgSlug?: string;
}) {
  const r = await publicClient.auth.social.mutate(input);
  await session.signIn(toStrings(r.tokens));
  return r.user;
}

export async function registerAccount(input: {
  orgSlug: string;
  name: string;
  email: string;
  password: string;
}) {
  await publicClient.auth.register.mutate(input);
}

export async function requestPasswordReset(email: string) {
  await publicClient.auth.requestPasswordReset.mutate({ email });
}

export async function resetPassword(token: string, next: string) {
  await publicClient.auth.resetPassword.mutate({ token, next });
}

export async function changePassword(current: string, next: string) {
  await api.auth.changePassword.mutate({ current, next });
}

export async function signOut() {
  try {
    await api.auth.logout.mutate();
  } catch {
    // Tanpa jaringan pun sesi lokal tetap dihapus.
  }
  await session.signOut();
}

/** Setelah akun dihapus di server, cukup buang sesi di perangkat. */
export const signOutLocal = () => session.signOut();

/** Salinan data pribadi sebagai teks JSON; server memverifikasi kata sandi lagi. */
export async function downloadMyData(password: string): Promise<string> {
  const res = await authedFetch(`${API_URL}/api/privacy/export`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `password=${encodeURIComponent(password)}`,
  });
  // Bila ditolak, server mengalihkan ke halaman web, bukan mengirim JSON.
  if (!res.ok || !res.headers.get("content-type")?.includes("application/json"))
    throw new Error("Data tidak bisa diunduh. Periksa kata sandi Anda.");
  return res.text();
}

/** Mengunggah foto sebagai byte mentah ke /api/upload; mengembalikan id berkas. */
export async function uploadFile(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const res = await authedFetch(`${API_URL}/api/upload`, {
    method: "POST",
    body: blob,
    headers: { "content-type": blob.type || "application/octet-stream" },
  });
  const body = (await res.json()) as { id?: string; error?: string };
  if (!res.ok || !body.id) throw new Error(body.error ?? "Gagal mengunggah foto");
  return body.id;
}

/** Sumber gambar untuk berkas privat: alamat server beserta token sesi. */
export async function fileSource(id: string) {
  const token = await session.accessToken();
  return {
    uri: `${API_URL}/api/files/${id}`,
    headers: { authorization: `Bearer ${token ?? ""}` },
  };
}

export function errorMessage(e: unknown): string {
  const m = (e as { message?: string })?.message;
  if (!m || /network|fetch|failed/i.test(m))
    return "Tidak dapat terhubung ke server. Periksa sinyal Anda.";
  try {
    const parsed = JSON.parse(m) as { message?: string }[];
    if (Array.isArray(parsed) && parsed[0]?.message) return parsed[0].message;
  } catch {
    // pesan biasa
  }
  return m;
}
