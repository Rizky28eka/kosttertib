import { api } from "../api/client";
import { useAsync } from "./useAsync";

/** Pengguna yang sedang masuk; perannya menentukan menu (izin tetap diperiksa server). */
export const useMe = () => useAsync(() => api.auth.me.query());
