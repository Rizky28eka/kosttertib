import { NextResponse, type NextRequest } from "next/server";
import { clientKey, createRateLimiter } from "@/server/lib-rate-limit";

// Halaman publik dibatasi per alamat agar tidak mudah dikeruk.
const publicPage = createRateLimiter({ limit: 60, windowMs: 60_000 });

/** Membatasi halaman publik dan meneruskan path ke server component. */
export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/k/") && !publicPage(clientKey(req.headers)))
    return new NextResponse("Terlalu banyak permintaan. Coba lagi sebentar.", {
      status: 429,
      headers: { "retry-after": "60" },
    });
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api|_next|auth).*)"] };
