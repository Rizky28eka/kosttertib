import { NextResponse } from "next/server";
import { TRPCError } from "@trpc/server";
import { createContext } from "@/server/context";
import { readUpload } from "@/server/services/files";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await createContext(req.headers);
  if (!ctx.user)
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id))
    return NextResponse.json({ error: "Berkas tidak ditemukan" }, { status: 404 });
  try {
    const f = await readUpload(ctx.db, ctx.user, id);
    return new NextResponse(new Uint8Array(f.bytes), {
      headers: {
        "content-type": f.mime,
        "x-content-type-options": "nosniff",
        "content-disposition": "inline",
        "cache-control": "private, max-age=0",
      },
    });
  } catch (e) {
    if (e instanceof TRPCError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
