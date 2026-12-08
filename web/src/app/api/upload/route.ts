import { NextResponse } from "next/server";
import { TRPCError } from "@trpc/server";
import { createContext } from "@/server/context";
import { crossOrigin } from "@/server/lib-http";
import { MAX_UPLOAD_BYTES, saveUpload } from "@/server/services/files";

/** Unggah berkas untuk klien mobile dan formulir web: kirim byte mentah. */
export async function POST(req: Request) {
  if (crossOrigin(req))
    return NextResponse.json({ error: "Asal permintaan ditolak" }, { status: 403 });
  const ctx = await createContext(req.headers);
  if (!ctx.user)
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu" }, { status: 401 });
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES)
    return NextResponse.json({ error: "Berkas maksimal 5 MB" }, { status: 413 });
  try {
    const bytes = new Uint8Array(await req.arrayBuffer());
    return NextResponse.json(await saveUpload(ctx.db, ctx.user, bytes));
  } catch (e) {
    if (e instanceof TRPCError) {
      return NextResponse.json(
        { error: e.message },
        { status: e.code === "PAYLOAD_TOO_LARGE" ? 413 : 400 },
      );
    }
    throw e;
  }
}
