import { NextResponse } from "next/server";
import { diagnose } from "@/lib/diagnose";
import { checkKey, serverError } from "@/lib/v1/common";
import { handleDiagnose } from "@/lib/v1/diagnose";
import { takeQuota } from "@/lib/v1/quota";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const { status, body } = checkKey(req) ?? (await handleDiagnose(req, diagnose, takeQuota).catch(serverError));
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
