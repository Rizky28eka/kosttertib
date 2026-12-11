"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/** Toast shadcn (Sonner). Tema mengikuti sistem, sama seperti aplikasi; tanpa next-themes. */
export function Toaster(props: ToasterProps) {
  return <Sonner theme="system" position="top-center" richColors closeButton {...props} />;
}
