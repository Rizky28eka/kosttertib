import { NextResponse } from "next/server";
import { getHealth } from "@/server/services/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const { httpStatus, ...body } = await getHealth();
  return NextResponse.json(body, { status: httpStatus, headers: { "cache-control": "no-store" } });
}
