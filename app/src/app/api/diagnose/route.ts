import { NextResponse } from "next/server";
import { diagnose, PROMPT_VERSION } from "@/lib/diagnose";
import { logEvent } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 30;

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.itemId !== "string") {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const imageType = TYPES.find((t) => t === body.imageType);
  if (typeof body.imageBase64 === "string" && body.imageBase64.length > 7_000_000) {
    return NextResponse.json({ error: "사진이 너무 커요." }, { status: 413 });
  }
  const started = Date.now();
  try {
    const result = await diagnose({
      itemId: body.itemId,
      symptom: String(body.symptom ?? "").slice(0, 300),
      imageBase64: typeof body.imageBase64 === "string" ? body.imageBase64 : undefined,
      imageType,
    });
    // 사진과 증상 원문은 저장하지 않음
    await logEvent("diagnose", {
      item_id: body.itemId,
      fault_ids: result.candidates.map((c) => c.faultId),
      unsure: result.unsure,
      mode: result.mode,
      age_band: body.age ?? null,
      prompt_version: PROMPT_VERSION,
      latency_ms: Date.now() - started,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "진단 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
