import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { authedProcedure, permit, router } from "./trpc";
import { privacyRequests, users } from "../db/schema";
import { eraseAccount } from "../services/privacy";

export const privacyRouter = router({
  /** Hak setiap pengguna atas akunnya sendiri; tidak bergantung peran. */
  erase: authedProcedure
    .input(z.object({ password: z.string().min(1).max(128) }))
    .mutation(async ({ ctx, input }) => {
      await eraseAccount(ctx.db, ctx.user, input.password);
      return { ok: true };
    }),

  /** Catatan permintaan data di organisasi, untuk pertanggungjawaban pemilik. */
  requests: permit("audit.read").query(({ ctx }) =>
    ctx.db
      .select({ request: privacyRequests, userName: users.name })
      .from(privacyRequests)
      .innerJoin(users, eq(users.id, privacyRequests.userId))
      .where(eq(privacyRequests.orgId, ctx.user.orgId))
      .orderBy(desc(privacyRequests.createdAt)),
  ),
});
