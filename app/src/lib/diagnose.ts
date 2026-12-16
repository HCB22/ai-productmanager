import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { faultsForItem, itemById, type FaultType } from "../data/faults";

export const PROMPT_VERSION = "v1";
export const MODEL = "claude-opus-5-5";

export interface Candidate {
  faultId: string;
  likelihood: "high" | "medium" | "low";
  reason: string;
}

export interface DiagnoseResult {
  candidates: Candidate[];
  unsure: boolean;
  mode: "ai" | "demo";
}

const ResultSchema = z.object({
  candidates: z
    .array(
      z.object({
        faultId: z.string(),
        likelihood: z.enum(["high", "medium", "low"]),
        reason: z.string(),
      }),
    )
    .max(3),
  unsure: z.boolean(),
});

const SYSTEM = `당신은 고장 난 물건의 원인을 추정하는 수리 상담 도우미입니다.
- 사용자가 보낸 사진과 증상을 보고, 주어진 "고장 유형 목록"에서만 가능성이 높은 원인을 최대 3개 고릅니다.
- 목록에 없는 원인, 가격, 수리 방법을 지어내지 않습니다.
- 사진이 해당 물건이 아니거나 판단 근거가 부족하면 candidates를 비우고 unsure를 true로 합니다.
- reason은 쉬운 한국어 한 문장으로, 사진이나 증상에서 본 근거를 씁니다. 확정 진단처럼 말하지 않습니다.
- likelihood는 high, medium, low 중 하나이며 가능성이 높은 순서로 정렬합니다.`;

function faultList(faults: FaultType[]) {
  return faults.map((f) => `- ${f.id}: ${f.name} (대표 증상: ${f.symptoms.join(", ")})`).join("\n");
}

export async function diagnose(input: {
  itemId: string;
  symptom: string;
  imageBase64?: string;
  imageType?: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
}): Promise<DiagnoseResult> {
  const item = itemById(input.itemId);
  if (!item) throw new Error("unknown item");
  const faults = faultsForItem(item.id);

  if (!process.env.ANTHROPIC_API_KEY || !input.imageBase64) {
    return demoDiagnose(faults, input.symptom);
  }

  const client = new Anthropic();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    {
      type: "image",
      source: { type: "base64", media_type: input.imageType ?? "image/jpeg", data: input.imageBase64 },
    },
    {
      type: "text",
      text: `물건: ${item.name}\n증상: ${input.symptom || "(입력 없음)"}\n\n고장 유형 목록:\n${faultList(faults)}`,
    },
  ];

  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(ResultSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });

  if (res.stop_reason === "refusal" || !res.parsed_output) {
    return { candidates: [], unsure: true, mode: "ai" };
  }
  const valid = new Set(faults.map((f) => f.id));
  const candidates = res.parsed_output.candidates.filter((c) => valid.has(c.faultId));
  return { candidates, unsure: res.parsed_output.unsure || candidates.length === 0, mode: "ai" };
}

// API 키가 없을 때: 증상 키워드로 고장 유형을 고르는 데모 모드
export function demoDiagnose(faults: FaultType[], symptom: string): DiagnoseResult {
  const text = symptom.replace(/\s/g, "");
  const scored = faults
    .map((f) => {
      const matched = f.symptoms.filter((s) =>
        s.split(" ").some((w) => w.length >= 2 && text.includes(w)),
      );
      return { f, hits: matched.length, matched: matched[0] ?? f.symptoms[0] };
    })
    .sort((a, b) => b.hits - a.hits);
  const top = scored.filter((s) => s.hits > 0).slice(0, 3);
  const picked = top.length ? top : scored.slice(0, 2);
  return {
    candidates: picked.map((s, i) => ({
      faultId: s.f.id,
      likelihood: top.length ? (i === 0 ? "high" : "medium") : "low",
      reason: top.length ? `입력한 증상이 \u2018${s.matched}\u2019 증상과 비슷해요.` : "증상 정보가 적어 흔한 원인을 보여 드려요.",
    })),
    unsure: top.length === 0,
    mode: "demo",
  };
}
