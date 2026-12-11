"use client";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { IconField, LockIcon } from "@/components/AuthFields";
import { resetAction } from "./actions";

export function ResetForm() {
  const [token, setToken] = useState<string | null>(null);
  // Galat ditampilkan dari dalam aksi, supaya galat yang sama muncul lagi bila diulang.
  const [, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
    const error = await resetAction(prev, fd);
    if (error) toast.error(error);
    return error;
  }, null);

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
      <input type="hidden" name="token" value={token ?? ""} />
      <IconField label="Kata sandi baru (min. 8, huruf dan angka)" icon={LockIcon}>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </IconField>
      <IconField label="Ulangi kata sandi baru" icon={LockIcon}>
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
      </IconField>
      <button type="submit" disabled={pending || !token}>
        Simpan kata sandi
      </button>
    </form>
  );
}
