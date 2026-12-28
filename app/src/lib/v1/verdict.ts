// POST /api/v1/verdict: 수리/교체 판정만 계산. AI·DB·외부 서비스를 쓰지 않고, 기준은 decide() 한 곳에만 있어요.
import { z } from "zod";
import { decide, RULE_VERSION, VERDICT_TEXT } from "../verdict.ts";
import { invalid, readJson, type ApiResult } from "./common.ts";

const won = (min: number) => z.number().int().min(min).max(100_000_000);
const Body = z.strictObject({
  repairMax: won(0),
  newPriceMin: won(1000),
  newPriceMax: won(1000),
  age: z.enum(["lt1", "1to3", "3to5", "gt5"]),
  diy: z.enum(["easy", "normal", "pro"]),
}).refine((v) => v.newPriceMin <= v.newPriceMax, { path: ["newPriceMax"] });

export async function handleVerdict(req: Request): Promise<ApiResult> {
  const r = await readJson(req, 2048);
  if (r.fail) return r.fail;
  const p = Body.safeParse(r.json);
  if (!p.success) return invalid(p.error.issues);
  const v = p.data, verdict = decide(v), newPriceMid = (v.newPriceMin + v.newPriceMax) / 2;
  return {
    status: 200,
    body: {
      verdict,
      title: VERDICT_TEXT[verdict].title,
      newPriceMid,
      repairPercent: Math.round((v.repairMax / newPriceMid) * 1000) / 10, // 보여 주기용. 판정은 반올림 전 값으로 해요
      currency: "KRW",
      ruleVersion: RULE_VERSION,
    },
  };
}
