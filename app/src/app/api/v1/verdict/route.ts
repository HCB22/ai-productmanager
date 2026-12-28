import { NextResponse } from "next/server";
import { serverError } from "@/lib/v1/common";
import { handleVerdict } from "@/lib/v1/verdict";

export const runtime = "nodejs";
// 개인정보도 우리 키도 쓰지 않는 계산이라 다른 팀 웹페이지에서 바로 불러도 돼요
const HEADERS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };

export async function POST(req: Request) {
  const { status, body } = await handleVerdict(req).catch(serverError);
  return NextResponse.json(body, { status, headers: HEADERS });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...HEADERS, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
}
