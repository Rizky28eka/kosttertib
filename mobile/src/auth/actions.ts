import * as client from "../api/client";
import { t } from "../ui/strings";
import { loginErrorKind } from "./password";

/** Pembungkus yang mengembalikan pesan galat siap tampil (atau null bila berhasil). */
export async function doLogin(email: string, password: string): Promise<string | null> {
  try {
    await client.signIn(email, password);
    return null;
  } catch (e) {
    const k = loginErrorKind(e);
    return k === "network"
      ? t.auth.errNetwork
      : k === "rate"
        ? t.auth.errRate
        : t.auth.errCredentials;
  }
}

export async function doRegister(
  input: Parameters<typeof client.registerAccount>[0],
): Promise<string | null> {
  try {
    await client.registerAccount(input);
    return null;
  } catch (e) {
    const m = (e as { message?: string })?.message ?? "";
    const code = (e as { data?: { code?: string } })?.data?.code;
    if (code === "NOT_FOUND" || /kode kos/i.test(m)) return t.auth.errOrg;
    if (loginErrorKind(e) === "network") return t.auth.errNetwork;
    if (code === "BAD_REQUEST") return client.errorMessage(e);
    // Email terpakai dan galat lain: pesan sama agar keberadaan akun tidak bocor.
    return t.auth.errRegister;
  }
}

export async function doRequestReset(email: string): Promise<string | null> {
  try {
    await client.requestPasswordReset(email);
    return null;
  } catch (e) {
    return loginErrorKind(e) === "network"
      ? t.auth.errNetwork
      : loginErrorKind(e) === "rate"
        ? t.auth.errRate
        : null;
  }
}

export async function doReset(token: string, next: string): Promise<string | null> {
  try {
    await client.resetPassword(token, next);
    return null;
  } catch (e) {
    return client.errorMessage(e);
  }
}

export async function doChangePassword(current: string, next: string): Promise<string | null> {
  try {
    await client.changePassword(current, next);
    return null;
  } catch (e) {
    return client.errorMessage(e);
  }
}
