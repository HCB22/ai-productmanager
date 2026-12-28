import { NextResponse } from "next/server";
import { searchPlaces } from "@/lib/kakao";
import { handleCenters } from "@/lib/v1/centers";
import { checkKey, serverError } from "@/lib/v1/common";
import { takeQuota } from "@/lib/v1/quota";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { status, body } = checkKey(req) ?? (await handleCenters(req, searchPlaces, takeQuota).catch(serverError));
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
