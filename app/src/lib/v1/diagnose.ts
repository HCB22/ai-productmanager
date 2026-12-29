// POST /api/v1/diagnose: 사진 → 원인 후보만. 고칠지 바꿀지는 정하지 않아요(→ /api/v1/verdict).
// 사진과 증상은 저장하지 않아요. AI가 사진을 못 봤으면 증상 규칙으로 대신 답하지 않고 실패로 알려요.
import process from "node:process";
import { z } from "zod";
import { COST_DATE, COST_SOURCE, faultById, itemById, ITEMS, priceTable, repairCost } from "../../data/faults.ts";
import { findModel } from "../../data/models.ts";
import { matchBrand } from "../../data/repair-links.ts";
import { AI_NOTICE } from "../ai-notice.ts";
import { isDanger } from "../checks.ts";
import type { diagnose, DiagnoseResult } from "../diagnose.ts";
import { maskContact } from "../mask.ts";
import { pickPrice } from "../price.ts";
import { fail, invalid, readJson, type ApiResult } from "./common.ts";
import { overLimit, type TakeQuota } from "./quota.ts";

export const MAX_DIAGNOSE_BYTES = 4_000_000; // Vercel 함수가 받는 최대 크기(4.5MB)보다 작게

// 파일 앞부분이 정말 JPEG/PNG인지 (base64로 바꾼 뒤의 첫 글자)
const HEAD = { "image/jpeg": "/9j/", "image/png": "iVBORw0KGgo" } as const;
const Body = z.strictObject({
  itemId: z.string().refine((id) => ITEMS.some((i) => i.id === id)),
  images: z.array(z.strictObject({ type: z.enum(["image/jpeg", "image/png"]), data: z.base64() })
    .refine((m) => m.data.startsWith(HEAD[m.type]))).min(1).max(4),
  symptom: z.string().trim().max(200).optional(),
});

export async function handleDiagnose(req: Request, run: typeof diagnose, take: TakeQuota, hasAi = !!process.env.GEMINI_API_KEY): Promise<ApiResult> {
  const r = await readJson(req, MAX_DIAGNOSE_BYTES);
  if (r.fail) return r.fail;
  const p = Body.safeParse(r.json);
  if (!p.success) return invalid(p.error.issues);
  if (!hasAi) return fail(503, "NOT_CONFIGURED", "사진 진단이 아직 준비되지 않았어요.");
  if (!(await take("diagnose"))) return overLimit();
  const { itemId, images, symptom = "" } = p.data, item = itemById(itemId)!;
  let d: DiagnoseResult;
  try {
    d = await run({ itemId, symptom: maskContact(symptom), media: images.map((m, i) => ({ ...m, label: `사진 ${i + 1}` })) });
  } catch (e) {
    console.error("v1 diagnose", e instanceof Error ? e.message : "");
    return fail(502, "AI_FAILED", "AI가 답하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  const danger = isDanger(item.category, symptom);
  const brand = matchBrand(d.productGuess); // 사진에서 알아본 회사의 공식 수리비가 있으면 그 값으로
  const model = findModel(itemId, d.productGuess, brand); // 휴대폰·이어폰은 알아본 기종의 수리비로
  const price = pickPrice(priceTable(item, brand, model), null, d.priceGuess);
  return {
    status: 200,
    body: {
      itemId,
      unsure: d.unsure,
      observation: d.observation,
      candidates: d.candidates.map((c) => {
        const f = faultById(c.faultId)!, cost = repairCost(f, brand, model);
        return {
          faultId: f.id, name: f.name, likelihood: c.likelihood, reason: c.reason, check: f.check,
          safety: f.safety ?? null,
          diy: danger ? "pro" : f.diy, // 탄 냄새·불꽃이면 어떤 원인이든 직접 고치기로 이어지지 않게
          repairMin: cost.min, repairMax: cost.max,
        };
      }),
      // 알아보지 못했으면 가격을 붙이지 않아요
      newPrice: d.unsure ? null : price,
      currency: "KRW",
      costSource: `${COST_SOURCE}, ${COST_DATE}`,
      notice: AI_NOTICE,
    },
  };
}
