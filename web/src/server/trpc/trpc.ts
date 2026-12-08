import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { scopeFor, type Action, type Role, type Scope } from "@kosttertib/shared";
import type { Db } from "../db/client";
import type { AuthUser } from "../services/auth";

export type Context = {
  db: Db;
  user: AuthUser | null;
  /** Token akses mentah dari permintaan (untuk keluar dan ubah kata sandi). */
  accessToken: string | null;
};

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // Galat tak terduga bisa memuat query dan nilai parameternya: catat di server, jangan dikirim.
    const internal = error.code === "INTERNAL_SERVER_ERROR";
    if (internal) console.error("[trpc]", error.cause ?? error);
    return {
      ...shape,
      ...(internal && { message: "Terjadi kesalahan di server. Coba lagi." }),
      data: {
        ...shape.data,
        ...(internal && { stack: undefined }),
        zodIssues:
          error.cause instanceof ZodError ? error.cause.issues.map((i) => i.message) : null,
      },
    };
  },
});

export const router = t.router;
export const createCallerFactory = t.createCallerFactory;
export const publicProcedure = t.procedure;

export const authedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user)
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu" });
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/**
 * Penjaga izin di server. Menolak bila matriks (docs/peran.md) bernilai "deny",
 * dan meneruskan cakupan (all/own/assigned/vacant) agar handler membatasi datanya.
 */
export function permit(action: Action) {
  return authedProcedure.use(({ ctx, next }) => {
    const scope: Scope = scopeFor(ctx.user.role as Role, action);
    if (scope === "deny") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Anda tidak berwenang melakukan aksi ini",
      });
    }
    return next({ ctx: { ...ctx, scope } });
  });
}
