"use client";
import { useActionState, useEffect, useState } from "react";
import { resetAction } from "./actions";

export function ResetForm() {
  const [token, setToken] = useState<string | null>(null);
  const [error, action, pending] = useActionState(resetAction, null);

  // Token ada di bagian # agar tidak pernah terkirim lewat URL ke server atau log.
  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  }, []);

  if (token === "")
    return (
      <p role="alert">Tautan tidak lengkap. Minta tautan baru dari halaman lupa kata sandi.</p>
    );
  return (
    <form action={action} className="auth-fields">
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <input type="hidden" name="token" value={token ?? ""} />
      <label>
        Kata sandi baru (min. 8, huruf dan angka)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <label>
        Ulangi kata sandi baru
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <button type="submit" disabled={pending || !token}>
        Simpan kata sandi
      </button>
    </form>
  );
}
