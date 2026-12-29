// HTML 프로토타입용: 앱(app/src)의 데이터와 로직을 그대로 가져와 브라우저 전역으로 노출
export { ITEMS, FAULTS, COST_SOURCE, COST_DATE, faultById, itemById, faultsForItem, repairCost, priceTable } from "../../app/src/data/faults.ts";
export { findModel } from "../../app/src/data/models.ts";
export { brandsFor, E_WASTE_SOURCE, eWasteAnswer, eWasteRules, mapLinks, makerById, resolveBrand, E_WASTE_PICKUP, REPLACE_NOTE, replaceLinks, repairLinks, shoppingLinks, fallbackRoute } from "../../app/src/data/repair-links.ts";
export { decide, VERDICT_TEXT } from "../../app/src/lib/verdict.ts";
export { preparePhoto, prepareVideo } from "../../app/src/lib/media.ts";
export { demoDiagnose } from "./demo.ts";
export { parsePrice, pickPrice, newPriceLabel, PRICE_SOURCE_TEXT } from "../../app/src/lib/price.ts";
export { PURCHASES, contactSteps } from "../../app/src/lib/contacts.ts";
export { buildSpeech, koreanVoice, speak, stopSpeaking } from "../../app/src/lib/speech.ts";
