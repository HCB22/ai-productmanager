import { NextResponse } from "next/server";
import { logEvent } from "@/lib/log";

// share: 자녀·가족에게 결과 보내기 (value: share = 공유 창으로 보냄, copy = 글 복사)
// wrong_number: "번호가 틀렸어요" 신고 (value: 회사 id 또는 label)
// helpful: 앱이 진단을 DB에 저장하기 전까지만 쓰는 클릭 기록. 👍/👎 비율의 집계 기준은 feedback 테이블이에요.
// diagnosisId: 저장된 진단이면 이어 붙임(없는 ID면 logEvent가 ID 없이 남김)
const KINDS = ["helpful", "next_action", "share", "wrong_number"] as const;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const kind = KINDS.find((k) => k === body?.kind);
  if (!kind) return NextResponse.json({ error: "bad request" }, { status: 400 });
  await logEvent(kind, {
    item_id: String(body.itemId ?? ""),
    verdict: String(body.verdict ?? ""),
    value: String(body.value ?? ""),
  }, typeof body.diagnosisId === "string" ? body.diagnosisId : null);
  return NextResponse.json({ ok: true });
}
