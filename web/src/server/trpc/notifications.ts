import { z } from "zod";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { NOTIFICATION_TYPES } from "@kosttertib/shared";
import { authedProcedure, router } from "./trpc";
import { notificationPreferences, notifications } from "../db/schema";
import { preferencesOf } from "../services/notifications";
import { notFound } from "./helpers";

/** Milik pengguna sendiri; berlaku untuk semua peran, jadi tidak memakai matriks izin. */
const mine = (userId: string) =>
  and(eq(notifications.userId, userId), eq(notifications.inApp, true));

export const notificationsRouter = router({
  list: authedProcedure.query(async ({ ctx }) => {
    const items = await ctx.db
      .select()
      .from(notifications)
      .where(mine(ctx.user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    const [{ n } = { n: 0 }] = await ctx.db
      .select({ n: count() })
      .from(notifications)
      .where(and(mine(ctx.user.id), isNull(notifications.readAt)));
    return { items, unread: n };
  }),

  markRead: authedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.id, input.id), mine(ctx.user.id)))
        .returning({ id: notifications.id });
      if (!row) notFound("Notifikasi");
      return { ok: true };
    }),

  markAllRead: authedProcedure.mutation(async ({ ctx }) => {
    await ctx.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(mine(ctx.user.id), isNull(notifications.readAt)));
    return { ok: true };
  }),

  preferences: authedProcedure.query(({ ctx }) => preferencesOf(ctx.db, ctx.user.id)),

  setPreference: authedProcedure
    .input(
      z.object({
        type: z.enum(NOTIFICATION_TYPES),
        inApp: z.boolean(),
        push: z.boolean(),
        email: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { type, ...channels } = input;
      await ctx.db
        .insert(notificationPreferences)
        .values({ userId: ctx.user.id, type, ...channels })
        .onConflictDoUpdate({
          target: [notificationPreferences.userId, notificationPreferences.type],
          set: channels,
        });
      return { ok: true };
    }),
});
