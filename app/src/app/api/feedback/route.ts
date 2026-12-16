import { NextResponse } from "next/server";
import { logEvent } from "@/lib/log";

const KINDS = ["helpful", "next_action"] as const;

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
