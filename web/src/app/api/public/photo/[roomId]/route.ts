import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { clientKey, createRateLimiter } from "@/server/lib-rate-limit";
import { getPublicPhoto } from "@/server/services/listing";

const allow = createRateLimiter({ limit: 120, windowMs: 60_000 });

export async function GET(req: Request, { params }: { params: Promise<{ roomId: string }> }) {
  if (!allow(clientKey(req.headers)))
    return new NextResponse(null, { status: 429, headers: { "retry-after": "60" } });
  const { roomId } = await params;
  const photo = /^[0-9a-f-]{36}$/.test(roomId) ? await getPublicPhoto(getDb(), roomId) : null;
  if (!photo) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(photo.bytes), {
    headers: {
      "content-type": photo.mime,
      "x-content-type-options": "nosniff",
      // Singkat: kamar bisa terisi sewaktu-waktu.
      "cache-control": "public, max-age=300",
    },
  });
}
