import { NextResponse } from "next/server";
import { diagnose, PROMPT_VERSION, type MediaInput } from "@/lib/diagnose";
import { logEvent } from "@/lib/log";
import { OWNERSHIPS } from "@/lib/ownership";
import { RULE_VERSION } from "@/lib/verdict";

const OWNERSHIP_IDS = OWNERSHIPS.map((o) => o.id);

export const runtime = "nodejs";
export const maxDuration = 60;

const TYPES = ["image/jpeg", "image/png"] as const;
const MAX_TOTAL = 12_000_000;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.itemId !== "string") {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const media: MediaInput[] = (Array.isArray(body.media) ? body.media : [])
    .slice(0, 6)
    .filter((m: unknown): m is MediaInput => {
      const x = m as MediaInput;
      return typeof x?.data === "string" && TYPES.includes(x.type) && typeof x.label === "string";
    })
    .map((m: MediaInput) => ({ data: m.data, type: m.type, label: m.label.slice(0, 120) }));
  if (media.reduce((n, m) => n + m.data.length, 0) > MAX_TOTAL) {
    return NextResponse.json({ error: "사진이나 동영상이 너무 커요." }, { status: 413 });
  }
  const started = Date.now();
  try {
    const result = await diagnose({
      itemId: body.itemId,
      symptom: String(body.symptom ?? "").slice(0, 300),
      media,
      audioSummary: typeof body.audioSummary === "string" ? body.audioSummary.slice(0, 400) : undefined,
      productName: typeof body.productName === "string" && body.productName.trim() ? body.productName.trim().slice(0, 80) : undefined,
    });
    // 사진·동영상과 증상 원문은 저장하지 않음
    // 이 시점에는 진단 행이 아직 없어서 diagnosis_id 없이 남겨요. 진단을 DB에 저장하는 화면(시험판 preview/diagnose)은
    // 브라우저가 UUID를 먼저 만들고 → 진단 저장 → 그 ID로 diagnose 이벤트를 남겨요(supabase/schema.sql 참고).
    await logEvent("diagnose", {
      item_id: body.itemId,
      input_kind: body.kind === "video" ? "video" : "photo",
      fault_ids: result.candidates.map((c) => c.faultId),
      unsure: result.unsure,
      route: result.route,
      brand: typeof body.brand === "string" ? body.brand : null,
      mode: result.mode,
      age_band: body.age ?? null,
      product_name_given: typeof body.productName === "string" && body.productName.trim() !== "",
      price_given: typeof body.price === "number",
      ownership: OWNERSHIP_IDS.find((o) => o === body.ownership) ?? "own",
      product_recognized: result.productGuess !== null,
      prompt_version: PROMPT_VERSION,
      rule_version: RULE_VERSION,
      latency_ms: Date.now() - started,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "진단 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
