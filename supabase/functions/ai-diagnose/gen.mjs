// app/src의 고장 목록·안전 규칙에서 Edge Function에 필요한 것만 뽑아 _shared.js를 만들어요 (build.sh가 실행).
import { writeFileSync } from "node:fs";
import { ITEMS, FAULTS, OTHER_ITEM, OTHER_FAULTS, UNPRICED_ITEMS, UNPRICED_FAULTS } from "../../../app/src/data/faults.ts";
import { fallbackRoute } from "../../../app/src/data/repair-links.ts";
import { cleanTel, cleanKc } from "../../../app/src/lib/contacts.ts";
import { askRoute } from "../../../app/src/lib/demo.ts";
import { unsureWhy } from "../../../app/src/lib/unsure.ts";

const items = [...ITEMS, ...UNPRICED_ITEMS, OTHER_ITEM].map(({ id, category, name }) => ({ id, category, name }));
const faults = [...FAULTS, ...UNPRICED_FAULTS, ...OTHER_FAULTS].map(({ id, itemId, name, symptoms, diy, safety }) => ({ id, itemId, name, symptoms, diy, safety: !!safety }));
// 타입을 지운 자리에 남는 공백 정리
const fn = (f) => f.toString().replace(/[ \t]+([,)])/g, "$1").replace(/\)[ \t]+\{/g, ") {");
const out = `// 자동 생성 파일: build.sh로 만들어요. 직접 고치지 마세요. (원본: app/src/data/faults.ts 등)
export const ITEMS = ${JSON.stringify(items)};
export const FAULTS = ${JSON.stringify(faults)};
export const itemById = (id) => ITEMS.find((i) => i.id === id);
export const faultById = (id) => FAULTS.find((f) => f.id === id);
export const faultsForItem = (itemId) => FAULTS.filter((f) => f.itemId === itemId);
export ${fn(fallbackRoute)}
export ${fn(cleanTel)}
export ${fn(cleanKc)}
export ${fn(askRoute)}
export ${fn(unsureWhy)}
`;
writeFileSync(new URL("./_shared.js", import.meta.url), out);
console.log("built _shared.js", out.length);
