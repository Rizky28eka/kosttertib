"use client";

import { useEffect, useRef, useState } from "react";

type Gis = {
  accounts: {
    id: {
      initialize(cfg: {
        client_id: string;
        nonce: string;
        callback: (r: { credential?: string }) => void;
      }): void;
      renderButton(el: HTMLElement, opts: Record<string, string>): void;
    };
  };
};

declare global {
  interface Window {
    google?: Gis;
  }
}

const SRC = "https://accounts.google.com/gsi/client";

function loadGis(): Promise<Gis> {
  if (window.google) return Promise.resolve(window.google);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (window.google ? resolve(window.google) : reject(new Error("GIS kosong")));
    s.onerror = () => reject(new Error("Skrip Google gagal dimuat"));
    document.head.append(s);
  });
}

/**
 * Tombol "Masuk dengan Google" (Google Identity Services). Tombol hanya menghasilkan ID token;
 * server yang memverifikasi tanda tangan, audiens, dan nonce, lalu memutuskan akun mana yang masuk.
 * Pemilik dan staf tidak bisa masuk dengan cara ini (kebijakan T3.1c).
 */
export function GoogleSignIn({
  clientId,
  signIn,
}: {
  clientId: string;
  signIn: (input: {
    idToken: string;
    nonce: string;
    orgSlug?: string;
  }) => Promise<{ error: string } | void>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const slug = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Nonce baru untuk tiap pemuatan; hanya ID token dengan nonce ini yang diterima server.
    const nonce = crypto.randomUUID().replaceAll("-", "");
    loadGis()
      .then((gis) => {
        if (cancelled || !box.current) return;
        gis.accounts.id.initialize({
          client_id: clientId,
          nonce,
          callback: async ({ credential }) => {
            if (!credential) return setError("Google tidak mengirim token. Coba lagi.");
            setError(null);
            const res = await signIn({
              idToken: credential,
              nonce,
              orgSlug: slug.current?.value.trim() || undefined,
            });
            if (res?.error) setError(res.error);
          },
        });
        gis.accounts.id.renderButton(box.current, {
          theme: "outline",
          size: "large",
          text: "signin_with",
          locale: "id",
        });
      })
      .catch(() => setError("Tombol Google tidak dapat dimuat. Gunakan email dan kata sandi."));
    return () => {
      cancelled = true;
    };
  }, [clientId, signIn]);

  return (
    <div className="grid">
      <label>
        Kode kos (hanya untuk pendaftar baru)
        <input ref={slug} name="orgSlug" maxLength={60} autoComplete="off" />
      </label>
      <div ref={box} />
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
