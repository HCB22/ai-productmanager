import { NextResponse } from "next/server";
import { logEvent } from "@/lib/log";

// share: 자녀·가족에게 결과 보내기 (value: share = 공유 창으로 보냄, copy = 글 복사)
// wrong_number: "번호가 틀렸어요" 신고 (value: 회사 id 또는 label)
const KINDS = ["helpful", "next_action", "share", "wrong_number"] as const;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const kind = KINDS.find((k) => k === body?.kind);
  if (!kind) return NextResponse.json({ error: "bad request" }, { status: 400 });
  await logEvent(kind, {
    item_id: String(body.itemId ?? ""),
    verdict: String(body.verdict ?? ""),
    value: String(body.value ?? ""),
  });
  return NextResponse.json({ ok: true });
}
