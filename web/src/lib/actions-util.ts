import { TRPCError } from "@trpc/server";
import { redirect } from "next/navigation";
import { ZodError } from "zod";

export function errMsg(e: unknown): string | null {
  if (e instanceof TRPCError) {
    if (e.cause instanceof ZodError) return e.cause.issues[0]?.message ?? "Input tidak valid";
    return e.message;
  }
  return null;
}

/** Menjalankan aksi formulir; galat yang dikenal kembali ke halaman dengan pesan. */
export async function run(path: string, fn: () => Promise<unknown>): Promise<never> {
  try {
    await fn();
  } catch (e) {
    const m = errMsg(e);
    if (m === null) throw e;
    redirect(`${path}${path.includes("?") ? "&" : "?"}e=${encodeURIComponent(m)}`);
  }
  redirect(path);
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const int = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v === "" ? undefined : Number(v);
};
