// 앱(app/src)의 고장 유형 목록과 안전 규칙을 그대로 가져와 Edge Function에서 씀.
// 이 파일을 고친 뒤나 app/src/data/faults.ts를 바꾼 뒤에는 build.sh로 _shared.js를 다시 만들어 배포하세요.
export { ITEMS, itemById, faultById, faultsForItem } from "../../../app/src/data/faults.ts";
export { fallbackRoute } from "../../../app/src/data/repair-links.ts";
export { cleanTel, cleanKc } from "../../../app/src/lib/contacts.ts";
export { askRoute } from "../../../app/src/lib/demo.ts";
