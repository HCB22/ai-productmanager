import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSpeech, clean } from "./speech.ts";

test("결론 → 해야 할 일 → 연락처 순서", () => {
  const s = buildSpeech({ title: "고치는 게 이득이에요", action: "서비스센터에 전화하세요", contact: "삼성전자서비스 1588-3366" });
  assert.ok(s.indexOf("고치는") < s.indexOf("해야 할 일") && s.indexOf("해야 할 일") < s.indexOf("연락처"));
});
test("전화번호는 숫자를 하나씩", () => {
  assert.equal(clean("전화 1588-3366"), "전화 1 5 8 8, 3 3 6 6");
  assert.equal(clean("02-123-4567"), "0 2, 1 2 3, 4 5 6 7");
});
