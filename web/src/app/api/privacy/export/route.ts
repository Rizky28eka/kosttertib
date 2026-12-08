import { NextResponse } from "next/server";
import { TRPCError } from "@trpc/server";
import { createContext } from "@/server/context";
import { crossOrigin } from "@/server/lib-http";
import { clientKey, createRateLimiter } from "@/server/lib-rate-limit";
import { exportMyData } from "@/server/services/privacy";

const allow = createRateLimiter({ limit: 5, windowMs: 60_000 });
const back = (message: string) =>
  new NextResponse(null, {
    status: 303,
    headers: { location: `/privacy?e=${encodeURIComponent(message)}` },
  });

/** Unduhan salinan data pribadi; formulir mengirim kata sandi untuk verifikasi ulang. */
export async function POST(req: Request) {
  if (crossOrigin(req)) return new NextResponse("Asal permintaan ditolak", { status: 403 });
  const ctx = await createContext(req.headers);
  if (!ctx.user) return new NextResponse(null, { status: 303, headers: { location: "/login" } });
  if (!allow(clientKey(req.headers))) return back("Terlalu banyak percobaan. Coba lagi sebentar.");
  const form = await req.formData();
  try {
    const data = await exportMyData(ctx.db, ctx.user, String(form.get("password") ?? ""));
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="data-saya-kosttertib.json"',
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof TRPCError) return back(e.message);
    throw e;
  }
}
