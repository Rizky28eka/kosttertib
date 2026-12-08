import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { createContext } from "@/server/context";
import { appRouter } from "@/server/trpc/app";
import { crossOrigin } from "@/server/lib-http";
import { clientKey, createRateLimiter } from "@/server/lib-rate-limit";

const authLimit = createRateLimiter({ limit: 20, windowMs: 60_000 });
const PUBLIC_AUTH =
  /auth\.(login|register|registerOrganization|social|requestPasswordReset|resetPassword)\b/;

const handler = (req: Request) =>
  crossOrigin(req)
    ? new Response("Asal permintaan ditolak", { status: 403 })
    : PUBLIC_AUTH.test(decodeURIComponent(new URL(req.url).pathname)) &&
        !authLimit(clientKey(req.headers))
      ? new Response("Terlalu banyak percobaan", { status: 429, headers: { "retry-after": "60" } })
      : fetchRequestHandler({
          endpoint: "/api/trpc",
          req,
          router: appRouter,
          createContext: () => createContext(req.headers),
        });

export { handler as GET, handler as POST };
