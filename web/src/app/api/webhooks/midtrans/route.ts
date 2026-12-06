import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import {
  handleMidtransNotification,
  type MidtransNotification,
} from "@/server/integrations/midtrans";

export async function POST(req: Request) {
  let body: MidtransNotification;
  try {
    body = (await req.json()) as MidtransNotification;
  } catch {
    return NextResponse.json({ error: "JSON tidak valid" }, { status: 400 });
  }
  const e = env();
  const out = await handleMidtransNotification(getDb(), body, {
    enabled: e.MIDTRANS_ENABLED,
    serverKey: e.MIDTRANS_SERVER_KEY,
  });
  if (!out.ok) return NextResponse.json({ error: out.error }, { status: out.status });
  return NextResponse.json({ result: out.result });
}
