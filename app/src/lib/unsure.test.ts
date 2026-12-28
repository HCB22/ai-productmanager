import { test } from "node:test";
import assert from "node:assert/strict";
import { unsureWhy } from "./unsure.ts";

test("사진이 있고 AI가 '멀쩡해 보임'이라고 했을 때만 looks_ok", () => {
  assert.equal(unsureWhy("looks_ok", true), "looks_ok");
  assert.equal(unsureWhy("looks_ok", false), null); // 사진 없이 "사진에서는"이라고 말하지 않게
  for (const v of ["no_item", "no_match", null, undefined, 1, "<b>"]) assert.equal(unsureWhy(v, true), null, String(v));
});
