import { z } from "zod";
import { emailSchema, passwordSchema } from "@kosttertib/shared";
import { authedProcedure, publicProcedure, router } from "./trpc";
import * as auth from "../services/auth";

export const authRouter = router({
  registerOrganization: publicProcedure
    .input(
      z.object({
        orgName: z.string().trim().min(2).max(120),
        name: z.string().trim().min(2).max(120),
        email: emailSchema,
        password: passwordSchema,
      }),
    )
    .mutation(({ ctx, input }) => auth.registerOrganization(ctx.db, input)),

  /** Pendaftaran publik: peran selalu "calon penghuni". */
  register: publicProcedure
    .input(
      z.object({
        orgSlug: z.string().trim().min(2).max(60),
        name: z.string().trim().min(2).max(120),
        email: emailSchema,
        password: passwordSchema,
      }),
    )
    .mutation(({ ctx, input }) => auth.registerProspect(ctx.db, input)),

  login: publicProcedure
    .input(z.object({ email: emailSchema, password: z.string().min(1).max(128) }))
    .mutation(({ ctx, input }) => auth.login(ctx.db, input)),

  refresh: publicProcedure
    .input(z.object({ refreshToken: z.string().min(10) }))
    .mutation(({ ctx, input }) => auth.refreshSession(ctx.db, input.refreshToken)),

  logout: authedProcedure.mutation(async ({ ctx }) => {
    if (ctx.accessToken) await auth.logout(ctx.db, ctx.accessToken);
    return { ok: true };
  }),

  me: authedProcedure.query(({ ctx }) => ctx.user),

  changePassword: authedProcedure
    .input(z.object({ current: z.string().min(1), next: passwordSchema }))
    .mutation(async ({ ctx, input }) => {
      await auth.changePassword(ctx.db, ctx.user, input, ctx.accessToken ?? undefined);
      return { ok: true };
    }),

  requestPasswordReset: publicProcedure
    .input(z.object({ email: emailSchema }))
    .mutation(async ({ ctx, input }) => {
      await auth.requestPasswordReset(ctx.db, input.email);
      return { ok: true };
    }),

  resetPassword: publicProcedure
    .input(z.object({ token: z.string().min(10), next: passwordSchema }))
    .mutation(async ({ ctx, input }) => {
      await auth.resetPassword(ctx.db, input);
      return { ok: true };
    }),
});
