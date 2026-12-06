/** Pengambil ID token dari penyedia di perangkat. Server yang memverifikasi; klien hanya meneruskan. */
export type SocialProvider = "apple" | "google";
export type SocialResult =
  | { kind: "token"; idToken: string; nonce: string }
  | { kind: "cancelled" }
  | { kind: "unavailable" };

export interface SocialClient {
  signIn(provider: SocialProvider): Promise<SocialResult>;
}

/**
 * Bawaan: belum ada SDK penyedia yang dipasang karena ID klien milik pengguna belum ada.
 * Tombol tetap tampil dan menjelaskan dengan jujur bahwa cara ini belum tersedia.
 */
export const unconfiguredSocialClient: SocialClient = {
  signIn: async () => ({ kind: "unavailable" }),
};

let current: SocialClient = unconfiguredSocialClient;
export const getSocialClient = () => current;
export function setSocialClient(c: SocialClient) {
  current = c;
}
