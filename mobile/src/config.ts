/** Alamat server. Bukan rahasia; diatur lewat EXPO_PUBLIC_API_URL (lihat .env.example). */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
