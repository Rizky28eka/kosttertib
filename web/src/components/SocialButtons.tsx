"use client";

import { useState } from "react";

const g = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
} as const;

const GoogleMark = () => (
  <svg {...g}>
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3A7.2 7.2 0 0 1 5.36 14.3H1.4v3.1A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.36 14.31a7.2 7.2 0 0 1 0-4.62V6.58H1.4a12 12 0 0 0 0 10.84l3.96-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.6 4.58 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.4 6.58l3.96 3.1A7.2 7.2 0 0 1 12 4.75z"
    />
  </svg>
);

const FacebookMark = () => (
  <svg {...g}>
    <path
      fill="#1877F2"
      d="M24 12a12 12 0 1 0-13.900 11.900v-8.400h-3V12h3V9.400c0-3 1.800-4.700 4.500-4.700 1.300 0 2.700.2 2.700.2v3h-1.500c-1.500 0-2 .9-2 1.900V12h3.400l-.5 3.500h-2.900v8.400A12 12 0 0 0 24 12Z"
    />
  </svg>
);

/**
 * Tombol penyedia yang belum bisa dipakai. Diklik, ia menjelaskan alasannya dengan jujur
 * dan tidak mengirim apa pun ke server.
 */
function ComingSoon({
  label,
  mark,
  message,
}: {
  label: string;
  mark: React.ReactNode;
  message: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="social-item">
      <button type="button" className="secondary social-btn" onClick={() => setShown(true)}>
        {mark}
        {label}
      </button>
      {shown && (
        <p className="muted" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

/** Google yang ID klien-nya belum diisi di server: tombol tampil, tetapi belum berfungsi. */
export function GoogleNotConfigured() {
  return (
    <ComingSoon
      label="Masuk dengan Google"
      mark={<GoogleMark />}
      message="Masuk dengan Google belum diaktifkan: ID klien Google belum diisi oleh pengelola situs."
    />
  );
}

export function FacebookComingSoon() {
  return (
    <ComingSoon
      label="Masuk dengan Facebook"
      mark={<FacebookMark />}
      message="Masuk dengan Facebook sedang dikembangkan dan akan hadir di versi 2."
    />
  );
}
