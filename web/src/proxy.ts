import { NextResponse, type NextRequest } from "next/server";

/** Meneruskan path ke server component (dipakai untuk kembali setelah pembaruan sesi). */
export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api|_next|auth).*)"] };
