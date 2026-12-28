// 다른 팀에 여는 API(/api/v1/*)가 함께 쓰는 것: 실패 응답 모양, JSON 읽기, 접근 키 확인
import { createHash, timingSafeEqual } from "node:crypto";
import process from "node:process";
import type { z } from "zod";

export interface ApiResult { status: number; body: Record<string, unknown> }

export const fail = (status: number, code: string, error: string, extra: Record<string, unknown> = {}): ApiResult =>
  ({ status, body: { error, code, ...extra } });
export const serverError = () => fail(500, "INTERNAL_ERROR", "처리 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.");
export const tooLarge = () => fail(413, "BODY_TOO_LARGE", "요청이 너무 커요.");

// 정해 둔 항목 이름만 돌려주고, 보낸 값이나 모르는 항목 이름은 되돌려 주지 않아요
export const invalid = (issues: z.core.$ZodIssue[]) =>
  fail(400, "INVALID_INPUT", "입력값을 확인해 주세요.", { fields: [...new Set(issues.map((i) => String(i.path[0] ?? "(body)")))] });

// 형식·크기를 보고 JSON을 읽음. 문제가 있으면 fail에 실패 응답을 담음
export async function readJson(req: Request, maxBytes: number): Promise<{ json: unknown; fail?: undefined } | { fail: ApiResult }> {
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return { fail: fail(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type은 application/json이어야 해요.") };
  }
  if (Number(req.headers.get("content-length")) > maxBytes) return { fail: tooLarge() };
  const raw = await req.arrayBuffer();
  if (raw.byteLength > maxBytes) return { fail: tooLarge() };
  try {
    return { json: JSON.parse(new TextDecoder().decode(raw)) };
  } catch {
    return { fail: fail(400, "INVALID_JSON", "JSON 형식이 아니에요.") };
  }
}

// 우리 Gemini·카카오 사용량을 쓰는 API는 접근 키가 있어야 해요. 키를 정해 두지 않으면 아무도 못 쓰게 닫아 둠
export function checkKey(req: Request, expected = process.env.PARTNER_API_KEY): ApiResult | null {
  if (!expected) return fail(503, "NOT_CONFIGURED", "아직 열리지 않은 API예요.");
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(req.headers.get("x-api-key") ?? ""), hash(expected)) ? null : fail(401, "UNAUTHORIZED", "X-API-Key를 확인해 주세요.");
}
