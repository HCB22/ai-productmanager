// HTML 프로토타입용: 앱(app/src)의 데이터와 로직을 그대로 가져와 브라우저 전역으로 노출
export { ITEMS, FAULTS, COST_SOURCE, COST_DATE, REF_SOURCE, OTHER_ITEM, UNPRICED_ITEMS, hasNoPrice, repairCost, priceTable, anyFaultById, anyItemById } from "../../app/src/data/faults.ts";
export { MODELS, findModel, groupById, modelsFor } from "../../app/src/data/models.ts";
export { costRows, partText, withPaid } from "../../app/src/lib/costs.ts";
export { brandsFor, E_WASTE_SOURCE, eWasteAnswer, eWasteRules, mapLinks, makerById, resolveBrand, visitFeeText, E_WASTE_PICKUP, REPLACE_NOTE, replaceLinks, repairLinks, shoppingLinks, fallbackRoute } from "../../app/src/data/repair-links.ts";
export { recommend } from "../../app/src/lib/recommend.ts";
export { decide, routeForVerdict, RULE_VERSION, VERDICT_TEXT } from "../../app/src/lib/verdict.ts";
export { preparePhoto, prepareVideo } from "../../app/src/lib/media.ts";
export { demoDiagnose } from "./demo.ts";
export { parsePrice, pickPrice, newPriceLabel, PRICE_SOURCE_TEXT } from "../../app/src/lib/price.ts";
export { PURCHASES, contactSteps } from "../../app/src/lib/contacts.ts";
export { buildShareText, shareText } from "../../app/src/lib/share.ts";
export { AI_NOTICE } from "../../app/src/lib/ai-notice.ts";
export { buildSpeech, koreanVoice, speak, stopSpeaking } from "../../app/src/lib/speech.ts";
export { firstChecks, isDanger } from "../../app/src/lib/checks.ts";
export { SYMPTOM_CHIPS } from "../../app/src/data/symptom-words.ts";
