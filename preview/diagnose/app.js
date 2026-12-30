var FX = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // preview/src/entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    AI_NOTICE: () => AI_NOTICE,
    COST_DATE: () => COST_DATE,
    COST_SOURCE: () => COST_SOURCE,
    E_WASTE_PICKUP: () => E_WASTE_PICKUP,
    E_WASTE_SOURCE: () => E_WASTE_SOURCE,
    FAULTS: () => FAULTS,
    ITEMS: () => ITEMS,
    MODELS: () => MODELS,
    OTHER_ITEM: () => OTHER_ITEM,
    PRICE_SOURCE_TEXT: () => PRICE_SOURCE_TEXT,
    PURCHASES: () => PURCHASES,
    REF_SOURCE: () => REF_SOURCE,
    REPLACE_NOTE: () => REPLACE_NOTE,
    RULE_VERSION: () => RULE_VERSION,
    SYMPTOM_CHIPS: () => SYMPTOM_CHIPS,
    UNPRICED_ITEMS: () => UNPRICED_ITEMS,
    VERDICT_TEXT: () => VERDICT_TEXT,
    anyFaultById: () => anyFaultById,
    anyItemById: () => anyItemById,
    brandsFor: () => brandsFor,
    buildShareText: () => buildShareText,
    buildSpeech: () => buildSpeech,
    contactSteps: () => contactSteps,
    costRows: () => costRows,
    decide: () => decide,
    demoDiagnose: () => demoDiagnose2,
    eWasteAnswer: () => eWasteAnswer,
    eWasteRules: () => eWasteRules,
    fallbackRoute: () => fallbackRoute,
    findModel: () => findModel,
    firstChecks: () => firstChecks,
    groupById: () => groupById,
    hasNoPrice: () => hasNoPrice,
    isDanger: () => isDanger,
    koreanVoice: () => koreanVoice,
    makerById: () => makerById,
    mapLinks: () => mapLinks,
    modelsFor: () => modelsFor,
    newPriceLabel: () => newPriceLabel,
    parsePrice: () => parsePrice,
    partText: () => partText,
    pickPrice: () => pickPrice,
    preparePhoto: () => preparePhoto,
    prepareVideo: () => prepareVideo,
    priceTable: () => priceTable,
    recommend: () => recommend,
    repairCost: () => repairCost,
    repairLinks: () => repairLinks,
    replaceLinks: () => replaceLinks,
    resolveBrand: () => resolveBrand,
    routeForVerdict: () => routeForVerdict,
    shareText: () => shareText,
    shoppingLinks: () => shoppingLinks,
    speak: () => speak,
    stopSpeaking: () => stopSpeaking,
    visitFeeText: () => visitFeeText,
    withPaid: () => withPaid
  });

  // app/src/data/repair-links.ts
  var MAKERS = [
    {
      id: "samsung",
      name: "\uC0BC\uC131",
      center: "\uC0BC\uC131\uC804\uC790\uC11C\uBE44\uC2A4",
      aliases: ["\uC0BC\uC131", "samsung", "\uBE44\uC2A4\uD3EC\uD06C", "bespoke", "\uAC24\uB7ED\uC2DC", "galaxy"],
      tel: "1588-3366",
      telNote: "\uD3C9\uC77C 9~18\uC2DC, \uD1A0 9~13\uC2DC",
      onlineUrl: "https://www.samsungsvc.co.kr",
      visitUrl: "https://www.samsungsvc.co.kr/reserve/reserveEngineer",
      centerFindUrl: "https://www.samsung.com/sec/digitalplaza/centerMain/?centerYn=Y",
      centerQuery: "\uC0BC\uC131\uC804\uC790\uC11C\uBE44\uC2A4",
      verified: true,
      source: "https://www.samsung.com/sec/support/product-repair/"
    },
    {
      id: "lg",
      name: "LG",
      center: "LG\uC804\uC790 \uC11C\uBE44\uC2A4",
      aliases: ["lg", "\uC5D8\uC9C0", "\uC624\uBE0C\uC81C", "objet", "\uD4E8\uB9AC\uCF00\uC5B4", "\uD2B8\uB86C", "\uB514\uC624\uC2A4", "\uCF54\uB4DC\uC81C\uB85C", "\uADF8\uB7A8"],
      tel: "1544-7777",
      telNote: "\uD3C9\uC77C 9~18\uC2DC (\uAE34\uAE09 \uACE0\uC7A5 24\uC2DC\uAC04)",
      onlineUrl: "https://www.lge.co.kr/support",
      visitUrl: "https://www.lge.co.kr/support/service-engineer-reservation",
      centerFindUrl: "https://www.lge.co.kr/support/visit-center-reservation",
      centerQuery: "LG\uC804\uC790 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://www.lge.co.kr/support"
    },
    {
      id: "cuckoo",
      name: "\uCFE0\uCFE0",
      center: "\uCFE0\uCFE0 \uACE0\uAC1D\uC13C\uD130",
      aliases: ["\uCFE0\uCFE0", "cuckoo"],
      tel: "1588-8899",
      telNote: "\uAD6C\uB9E4 \uC81C\uD488 (\uB80C\uD0C8 \uC81C\uD488\uC740 1577-0010)",
      onlineUrl: "https://www.cuckoo.co.kr",
      visitUrl: "https://www.cuckoo.co.kr/mycuckoo/bizTripAsWrite",
      centerFindUrl: "https://www.cuckoo.co.kr/customer/customerServiceCenterFind",
      visitFee: "\uCFE0\uCFE0 \uCD9C\uC7A5\uBE44\uB294 2.7\uB9CC\uC6D0\uC774\uACE0, \uC5EC\uB984(6~8\uC6D4)\uC5D0\uB294 3\uB9CC\uC6D0\uC774\uC5D0\uC694.",
      centerQuery: "\uCFE0\uCFE0 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://www.cuckoo.co.kr"
    },
    {
      id: "dyson",
      name: "\uB2E4\uC774\uC2A8",
      center: "\uB2E4\uC774\uC2A8 \uACE0\uAC1D\uC9C0\uC6D0",
      aliases: ["\uB2E4\uC774\uC2A8", "dyson", "\uC5D0\uC5B4\uB7A9", "airwrap", "\uC288\uD37C\uC18C\uB2C9", "supersonic"],
      tel: "1588-4253",
      telNote: "\uD3C9\uC77C 9~18\uC2DC (\uC218\uC2E0\uC790 \uBD80\uB2F4 080-300-4253)",
      onlineUrl: "https://support.kr.dyson.com/supporthome.aspx",
      centerQuery: "\uB2E4\uC774\uC2A8 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://www.dyson.co.kr"
    },
    {
      id: "cuchen",
      name: "\uCFE0\uCCB8",
      center: "\uCFE0\uCCB8 \uACE0\uAC1D\uC9C0\uC6D0",
      aliases: ["\uCFE0\uCCB8", "cuchen"],
      tel: "1577-2797",
      onlineUrl: "https://www.cuchen.com",
      visitUrl: "https://www.cuchenmall.co.kr/shop/apply.php",
      visitFee: "\uCFE0\uCCB8 \uCD9C\uC7A5\uBE44\uB294 2.3\uB9CC\uC6D0\uC774\uC5D0\uC694.",
      centerQuery: "\uCFE0\uCCB8 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://www.cuchen.com"
    },
    {
      id: "skmagic",
      name: "SK\uB9E4\uC9C1",
      center: "SK\uB9E4\uC9C1 \uACE0\uAC1D\uC13C\uD130",
      aliases: ["sk\uB9E4\uC9C1", "skmagic", "sk magic", "\uC5D0\uC2A4\uCF00\uC774\uB9E4\uC9C1"],
      tel: "1600-6446",
      onlineUrl: "https://www.skmagic.com",
      visitUrl: "https://www.skintellixservice.com",
      visitFee: "SK\uB9E4\uC9C1 \uCD9C\uC7A5\uBE44\uB294 2.8\uB9CC\uC6D0\uC774\uACE0, \uC800\uB141\uACFC \uD734\uC77C\uC5D0\uB294 3.2\uB9CC\uC6D0\uC774\uC5D0\uC694.",
      centerQuery: "SK\uB9E4\uC9C1 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://www.skmagic.com"
    },
    {
      id: "xiaomi",
      name: "\uC0E4\uC624\uBBF8",
      center: "\uC0E4\uC624\uBBF8 \uC11C\uBE44\uC2A4\uC13C\uD130",
      aliases: ["\uC0E4\uC624\uBBF8", "xiaomi", "\uBBF8\uC9C0\uC544", "mijia", "redmi", "\uB808\uB4DC\uBBF8"],
      tel: "070-8015-1154",
      telNote: "\uD3C9\uC77C 9~18\uC2DC",
      onlineUrl: "https://www.mi.com/kr/support/",
      centerFindUrl: "https://www.mi.com/kr/support/service-centre/",
      centerQuery: "\uC0E4\uC624\uBBF8 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://www.mi.com/kr/support/service-centre/"
    },
    {
      id: "apple",
      name: "\uC560\uD50C",
      center: "Apple \uC9C0\uC6D0",
      aliases: ["\uC560\uD50C", "apple", "\uC544\uC774\uD3F0", "iphone", "\uC5D0\uC5B4\uD31F", "airpods", "\uC544\uC774\uD328\uB4DC", "ipad", "\uB9E5\uBD81", "macbook"],
      tel: "080-333-4000",
      onlineUrl: "https://support.apple.com/ko-kr/repair",
      centerFindUrl: "https://getsupport.apple.com",
      centerQuery: "\uC560\uD50C \uACF5\uC778 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: true,
      source: "https://support.apple.com/ko-kr/106932"
    },
    {
      id: "coway",
      name: "\uCF54\uC6E8\uC774",
      center: "\uCF54\uC6E8\uC774 \uACE0\uAC1D\uC13C\uD130",
      aliases: ["\uCF54\uC6E8\uC774", "coway"],
      onlineUrl: "https://www.coway.com",
      visitFee: "\uCF54\uC6E8\uC774 \uCD9C\uC7A5\uBE44\uB294 2.8\uB9CC\uC6D0\uC774\uACE0, \uD734\uC77C\uC5D0\uB294 3.3\uB9CC\uC6D0\uC774\uC5D0\uC694.",
      centerQuery: "\uCF54\uC6E8\uC774 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: false,
      source: "\uACF5\uC2DD \uD648\uD398\uC774\uC9C0\uC5D0\uC11C \uBC88\uD638\uB97C \uCC3E\uC9C0 \uBABB\uD568"
    },
    {
      id: "winia",
      name: "\uC704\uB2C8\uC544",
      center: "\uC704\uB2C8\uC544 \uACE0\uAC1D\uC13C\uD130",
      aliases: ["\uC704\uB2C8\uC544", "winia", "\uB524\uCC44"],
      onlineUrl: "https://www.winia.com",
      visitFee: "\uC704\uB2C8\uC544 \uC218\uB9AC\uB97C \uB9E1\uB294 \uD050\uC5D0\uC774\uB4DC\uC758 \uCD9C\uC7A5\uBE44\uB294 2.8\uB9CC\uC6D0\uBD80\uD130\uC774\uACE0, \uC800\uB141\xB7\uD734\uC77C\uACFC \uC5EC\uB984\uC5D0\uB294 \uB354 \uBE44\uC2F8\uC694.",
      centerQuery: "\uC704\uB2C8\uC544 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: false,
      source: "\uACF5\uC2DD \uD648\uD398\uC774\uC9C0\uC5D0\uC11C \uBC88\uD638\uB97C \uD655\uC778\uD558\uC9C0 \uBABB\uD568"
    },
    {
      id: "philips",
      name: "\uD544\uB9BD\uC2A4",
      center: "\uD544\uB9BD\uC2A4 \uACE0\uAC1D\uC9C0\uC6D0",
      aliases: ["\uD544\uB9BD\uC2A4", "philips"],
      onlineUrl: "https://www.philips.co.kr/c-s/support/contact",
      centerQuery: "\uD544\uB9BD\uC2A4 \uC11C\uBE44\uC2A4\uC13C\uD130",
      verified: false,
      source: "\uBB38\uC758 \uD398\uC774\uC9C0\uC5D0 \uC804\uD654\uBC88\uD638 \uC5C6\uC74C"
    }
  ];
  var MAKER_BY_ID = new Map(MAKERS.map((m) => [m.id, m]));
  var visitFeeText = (id) => {
    const fee = makerById(id)?.visitFee;
    return fee ? `\uCD9C\uC7A5\uBE44\uAC00 \uB530\uB85C \uBD99\uC744 \uC218 \uC788\uC5B4\uC694. ${fee}` : VISIT_FEE;
  };
  var makerById = (id) => id === "other" ? void 0 : MAKER_BY_ID.get(id);
  var BRANDS = [
    ...["samsung", "lg", "cuckoo", "dyson", "cuchen", "skmagic"].map((id) => ({ id, name: MAKER_BY_ID.get(id).name })),
    { id: "other", name: "\uB2E4\uB978 \uD68C\uC0AC\xB7\uBAA8\uB984" }
  ];
  var brandsFor = (itemId) => itemId === "smartphone" || itemId === "earbuds" ? [...BRANDS.slice(0, -1), { id: "apple", name: MAKER_BY_ID.get("apple").name }, BRANDS.at(-1)] : BRANDS;
  function matchBrand(text) {
    const t = (text ?? "").toLowerCase();
    if (!t.trim()) return "other";
    for (const m of MAKERS) if (m.aliases.some((a) => t.includes(a))) return m.id;
    return "other";
  }
  function resolveBrand(chip, productName, photoText) {
    if (chip !== "other") return { brand: chip, from: "chip" };
    const n = matchBrand(productName);
    if (n !== "other") return { brand: n, from: "name" };
    const g = matchBrand(photoText);
    if (g !== "other") return { brand: g, from: "photo" };
    return { brand: "other", from: "none" };
  }
  var CONSUMER_CENTER = { label: "1372 \uC18C\uBE44\uC790\uC0C1\uB2F4\uC13C\uD130 (\uC0C1\uB2F4\xB7\uD53C\uD574\uAD6C\uC81C)", url: "https://www.ccn.go.kr", tel: "1372" };
  function makerLinks(brand) {
    const m = makerById(brand);
    if (!m) return [];
    const check = m.verified ? "" : " (\uBC88\uD638 \uD655\uC778 \uD544\uC694)";
    const out = [{ label: `${m.center} \uC628\uB77C\uC778 \uC811\uC218\xB7\uC548\uB0B4${check}`, url: m.onlineUrl, tel: m.tel }];
    if (m.visitUrl) out.push({ label: `${m.center} \uCD9C\uC7A5 \uC218\uB9AC \uC811\uC218`, url: m.visitUrl });
    if (m.centerFindUrl) out.push({ label: `${m.center} \uC13C\uD130 \uCC3E\uAE30\xB7\uBC29\uBB38 \uC608\uC57D`, url: m.centerFindUrl });
    return out;
  }
  function centerMapLink(brand) {
    const q = makerById(brand)?.centerQuery ?? "\uAC00\uC804 \uC218\uB9AC";
    return { label: `\uCE74\uCE74\uC624\uB9F5\uC5D0\uC11C "${q}" \uCC3E\uAE30`, url: `https://map.kakao.com/?q=${encodeURIComponent(`\uB0B4 \uC8FC\uBCC0 ${q}`)}` };
  }
  var E_WASTE_PICKUP = { label: "\uD3D0\uAC00\uC804 \uBB34\uC0C1 \uBC29\uBB38\uC218\uAC70 \uC608\uC57D (\uD3C9\uC77C 8~18\uC2DC)", url: "https://www.15990903.or.kr", tel: "1599-0903" };
  var E_WASTE_SOURCE = { label: "\uCD9C\uCC98: \uAC15\uB3D9\uAD6C\uCCAD \uD3D0\uAC00\uC804 \uBB34\uC0C1 \uBC29\uBB38\uC218\uAC70 \uC548\uB0B4", url: "https://gangdong.go.kr/web/newportal/contents/gdp_005_004_010_004_002" };
  var LARGE_APPLIANCES = /* @__PURE__ */ new Set(["tv", "fridge", "aircon", "washer"]);
  var isLargeAppliance = (itemId) => LARGE_APPLIANCES.has(itemId);
  var eunNeun = (word) => {
    const c = word.charCodeAt(word.length - 1);
    return c >= 44032 && c <= 55203 && (c - 44032) % 28 !== 0 ? "\uC740" : "\uB294";
  };
  function eWasteAnswer(itemId, itemName) {
    if (isLargeAppliance(itemId)) {
      return { text: `${itemName}${eunNeun(itemName)} \uBB34\uB8CC\uB85C \uC9D1\uC5D0 \uC640\uC11C \uAC00\uC838\uAC00\uC694.`, action: E_WASTE_PICKUP };
    }
    return {
      text: `${itemName} 1\uAC1C\uB294 \uAC00\uAE4C\uC6B4 \uC8FC\uBBFC\uC13C\uD130 \uD3D0\uAC00\uC804 \uC218\uAC70\uD568\uC5D0 \uB123\uC73C\uC138\uC694.`,
      action: { label: "\uAC00\uAE4C\uC6B4 \uC8FC\uBBFC\uC13C\uD130 \uCC3E\uAE30", url: `https://map.kakao.com/?q=${encodeURIComponent("\uB0B4 \uC8FC\uBCC0 \uC8FC\uBBFC\uC13C\uD130")}` }
    };
  }
  function eWasteRules(itemId) {
    return [
      ...isLargeAppliance(itemId) ? ["\uB192\uC774 1m \uC774\uC0C1 \uD070 \uAC00\uC804(TV\xB7\uB0C9\uC7A5\uACE0\xB7\uC5D0\uC5B4\uCEE8\xB7\uC138\uD0C1\uAE30)\uC740 1\uAC1C\uB9CC \uC788\uC5B4\uB3C4 \uBB34\uB8CC\uB85C \uAC00\uC838\uAC00\uC694."] : ["\uC791\uC740 \uAC00\uC804\uC744 5\uAC1C \uC774\uC0C1 \uBAA8\uC73C\uBA74 \uC9D1\uC73C\uB85C \uC640\uC11C \uBB34\uB8CC\uB85C \uAC00\uC838\uAC00\uC694. \uC2E0\uCCAD: 1599-0903 (\uD3C9\uC77C 8~18\uC2DC)"],
      "\uBD80\uD488\uC744 \uB72F\uC5C8\uAC70\uB098 \uBD80\uC11C\uC9C4 \uC81C\uD488\uC740 \uC548 \uAC00\uC838\uAC00\uC694. \uAD6C\uCCAD\uC5D0 \uB300\uD615\uD3D0\uAE30\uBB3C\uB85C \uC2E0\uACE0(\uC720\uB8CC)\uD574 \uC8FC\uC138\uC694.",
      "\uAC00\uAD6C\uB294 \uC548 \uAC00\uC838\uAC00\uC694. \uAD6C\uCCAD\uC5D0 \uB300\uD615\uD3D0\uAE30\uBB3C\uB85C \uC2E0\uACE0\uD574 \uC8FC\uC138\uC694.",
      "\uB3D9\uB124\uB9C8\uB2E4 \uC870\uAE08 \uB2E4\uB97C \uC218 \uC788\uC5B4\uC694. \uAD6C\uCCAD\uC5D0 \uBB3C\uC5B4\uBCF4\uC138\uC694."
    ];
  }
  var CLOTHING_DONATION = [
    { label: "\uC544\uB984\uB2E4\uC6B4\uAC00\uAC8C \uBB3C\uD488 \uAE30\uC99D (\uBC29\uBB38\uC218\uAC70 \uAC00\uB2A5)", url: "https://www.beautifulstore.org" },
    { label: "\uAD7F\uC70C\uC2A4\uD1A0\uC5B4 \uBB3C\uD488 \uAE30\uC99D", url: "https://www.goodwillstore.org" },
    { label: "\uC637\uCE94 \uD5CC\uC637 \uAE30\uBD80 (\uD0DD\uBC30\xB7\uBC29\uBB38\uC218\uAC70)", url: "https://www.otcan.org" }
  ];
  var SHOP_QUERY = {
    earbuds: "\uC774\uC5B4\uD3F0 \uC218\uB9AC",
    kettle: "\uC18C\uD615\uAC00\uC804 \uC218\uB9AC",
    microwave: "\uC804\uC790\uB808\uC778\uC9C0 \uC218\uB9AC",
    hairdryer: "\uC18C\uD615\uAC00\uC804 \uC218\uB9AC",
    vacuum: "\uCCAD\uC18C\uAE30 \uC218\uB9AC",
    smartphone: "\uD734\uB300\uD3F0 \uC218\uB9AC",
    rice_cooker: "\uBC25\uC1A5 \uC218\uB9AC",
    fan: "\uC120\uD48D\uAE30 \uC218\uB9AC",
    airfryer: "\uC18C\uD615\uAC00\uC804 \uC218\uB9AC",
    heating_pad: "\uC804\uAE30\uC7A5\uD310 \uC218\uB9AC",
    humidifier: "\uAC00\uC2B5\uAE30 \uC218\uB9AC",
    washer: "\uC138\uD0C1\uAE30 \uC218\uB9AC",
    fridge: "\uB0C9\uC7A5\uACE0 \uC218\uB9AC",
    other_appliance: "\uAC00\uC804 \uC218\uB9AC",
    padding: "\uC637 \uC218\uC120",
    jeans: "\uC637 \uC218\uC120",
    shirt: "\uC637 \uC218\uC120",
    sneakers: "\uAD6C\uB450 \uC218\uC120",
    dress_shoes: "\uAD6C\uB450 \uC218\uC120",
    bag: "\uAC00\uBC29 \uC218\uC120"
  };
  function mapLinks(itemId) {
    const q = encodeURIComponent(`\uB0B4 \uC8FC\uBCC0 ${SHOP_QUERY[itemId] ?? "\uC218\uB9AC\uC810"}`);
    return [
      { label: `\uCE74\uCE74\uC624\uB9F5\uC5D0\uC11C "${SHOP_QUERY[itemId] ?? "\uC218\uB9AC\uC810"}" \uCC3E\uAE30`, url: `https://map.kakao.com/?q=${q}` },
      { label: `\uB124\uC774\uBC84 \uC9C0\uB3C4\uC5D0\uC11C "${SHOP_QUERY[itemId] ?? "\uC218\uB9AC\uC810"}" \uCC3E\uAE30`, url: `https://map.naver.com/p/search/${q}` }
    ];
  }
  function shoppingLinks(query) {
    const q = encodeURIComponent(query);
    return [
      { label: "\uB124\uC774\uBC84\uC1FC\uD551", url: `https://search.shopping.naver.com/search/all?query=${q}` },
      { label: "\uCFE0\uD321", url: `https://www.coupang.com/np/search?q=${q}` }
    ];
  }
  function fallbackRoute(category, diy, hasSafety) {
    if (diy === "easy" && !hasSafety) return "diy";
    if (category === "clothing") return "local_shop";
    return "service_center";
  }
  function replaceLinks(category) {
    if (category === "appliance") return [E_WASTE_PICKUP];
    const q = encodeURIComponent("\uB0B4 \uC8FC\uBCC0 \uC758\uB958\uC218\uAC70\uD568");
    return [
      ...CLOTHING_DONATION,
      { label: `\uCE74\uCE74\uC624\uB9F5\uC5D0\uC11C "\uC758\uB958\uC218\uAC70\uD568" \uCC3E\uAE30`, url: `https://map.kakao.com/?q=${q}` },
      { label: `\uB124\uC774\uBC84 \uC9C0\uB3C4\uC5D0\uC11C "\uC758\uB958\uC218\uAC70\uD568" \uCC3E\uAE30`, url: `https://map.naver.com/p/search/${q}` }
    ];
  }
  var REPLACE_NOTE = {
    appliance: "\uC4F0\uB358 \uAC00\uC804\uC740 \uBB34\uB8CC\uB85C \uBC84\uB9B4 \uC218 \uC788\uC5B4\uC694. \uC544\uB798 \uADDC\uCE59\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
    clothing: "\uBC84\uB9AC\uC9C0 \uB9D0\uACE0 \uAE30\uBD80\uD574 \uC8FC\uC138\uC694. \uAE68\uB057\uD558\uBA74 \uB2E4\uC2DC \uC785\uC744 \uBD84\uAED8 \uAC00\uACE0, \uAE30\uBD80\uAE08 \uC601\uC218\uC99D\uB3C4 \uBC1B\uC744 \uC218 \uC788\uC5B4\uC694. \uB9CE\uC774 \uB0A1\uC558\uC73C\uBA74 \uC758\uB958\uC218\uAC70\uD568\uC5D0 \uB123\uC5B4 \uC8FC\uC138\uC694."
  };
  function repairLinks(route, brand, itemId, category) {
    if (route === "service_center" && category === "appliance") {
      if (makerById(brand)) return [...makerLinks(brand), ...mapLinks(itemId)];
    }
    return mapLinks(itemId);
  }

  // app/src/data/models.ts
  var QAID_IPHONE = "\uD050\uC5D0\uC774\uB4DC \uC560\uD50C \uC218\uB9AC \uAC00\uACA9\uD45C (2026-12-01 \uAE30\uC900)";
  var QAID_AIRPODS = "\uD050\uC5D0\uC774\uB4DC \uC560\uD50C \uC218\uB9AC \uAC00\uACA9\uD45C (2025-09-22 \uAE30\uC900)";
  var SAMSUNG = "\uC0BC\uC131\uC804\uC790\uC11C\uBE44\uC2A4 \uC0C1\uB2F4 \uB2F5\uBCC0\uC744 \uC62E\uAE34 \uAE00 (2026-11 \uAE30\uC900)";
  var BUDS = "\uBC84\uC988 \uC218\uB9AC\uBE44\uB97C \uC815\uB9AC\uD55C \uAE00 (\uACF5\uC2DD \uD655\uC778 \uC804)";
  var APPLE_NEW = { newPriceMin: 115e4, newPriceMax: 219e4 };
  var GROUPS = [
    { id: "galaxy-s", itemId: "smartphone", brand: "samsung", name: "\uAC24\uB7ED\uC2DC S", source: SAMSUNG, newPriceMin: 1403600, newPriceMax: 1947e3 },
    { id: "galaxy-a", itemId: "smartphone", brand: "samsung", name: "\uAC24\uB7ED\uC2DC A", source: SAMSUNG, newPriceMin: 319e3, newPriceMax: 598400 },
    { id: "galaxy-flip", itemId: "smartphone", brand: "samsung", name: "\uAC24\uB7ED\uC2DC Z \uD50C\uB9BD", source: SAMSUNG, newPriceMin: 1683e3, newPriceMax: 1683e3 },
    { id: "galaxy-fold", itemId: "smartphone", brand: "samsung", name: "\uAC24\uB7ED\uC2DC Z \uD3F4\uB4DC", source: SAMSUNG, newPriceMin: 2278100, newPriceMax: 2577300 },
    { id: "iphone-new", itemId: "smartphone", brand: "apple", name: "\uC544\uC774\uD3F0 15 \uC774\uD6C4", source: QAID_IPHONE, ...APPLE_NEW },
    { id: "iphone-mid", itemId: "smartphone", brand: "apple", name: "\uC544\uC774\uD3F0 12~14", source: QAID_IPHONE, ...APPLE_NEW },
    { id: "iphone-old", itemId: "smartphone", brand: "apple", name: "\uC544\uC774\uD3F0 11 \uC774\uC804\xB7SE", source: QAID_IPHONE, ...APPLE_NEW },
    { id: "buds", itemId: "earbuds", brand: "samsung", name: "\uAC24\uB7ED\uC2DC \uBC84\uC988", source: BUDS, newPriceMin: 259e3, newPriceMax: 359e3 },
    { id: "airpods", itemId: "earbuds", brand: "apple", name: "\uC5D0\uC5B4\uD31F", source: QAID_AIRPODS, newPriceMin: 199e3, newPriceMax: 369e3 }
  ];
  var DEFAULT_GROUP = {
    smartphone: { apple: "iphone-new", samsung: "galaxy-s", other: "galaxy-s" },
    earbuds: { apple: "airpods", samsung: "buds", other: "buds" }
  };
  var groupById = (id) => GROUPS.find((g) => g.id === id);
  var defaultGroup = (itemId, brand) => groupById(DEFAULT_GROUP[itemId]?.[brand] ?? DEFAULT_GROUP[itemId]?.other);
  var man = (n) => `${(Math.round(n / 1e3) / 10).toLocaleString("ko-KR")}\uB9CC\uC6D0`;
  var one = (n) => ({ min: n, max: n });
  var iphones = (group, rows) => rows.map(([v, screen, battery]) => ({
    id: `iphone-${v}`,
    itemId: "smartphone",
    brand: "apple",
    group,
    name: `\uC544\uC774\uD3F0 ${ko(v)}`,
    costs: { "phone-screen": one(screen * 1e3), "phone-battery": one(battery * 1e3) }
  }));
  var KO = { pro: "\uD504\uB85C", max: "\uB9E5\uC2A4", plus: "\uD50C\uB7EC\uC2A4", mini: "\uBBF8\uB2C8", ultra: "\uC6B8\uD2B8\uB77C", air: "\uC5D0\uC5B4", se2: "SE 2\uC138\uB300", se3: "SE 3\uC138\uB300", xs: "XS", xr: "XR" };
  function ko(v) {
    return v.split("-").map((w) => KO[w] ?? w).join(" ");
  }
  var galaxies = (group, prefix, rows) => rows.map(([v, code, back, keep, battery, c1, c2]) => ({
    id: `galaxy-${v}`,
    itemId: "smartphone",
    brand: "samsung",
    group,
    codes: [code],
    name: `\uAC24\uB7ED\uC2DC ${prefix}${ko(v.replace(/^(fold|flip)/, "")).replace(/^[sa]\d/, (x) => x.toUpperCase())}`,
    costs: {
      "phone-screen": { min: back, max: keep, note: `\uAE68\uC9C4 \uBD80\uD488\uC744 \uC11C\uBE44\uC2A4\uC13C\uD130\uC5D0 \uBC18\uB0A9\uD558\uBA74 ${man(back)}, \uBC18\uB0A9\uD558\uC9C0 \uC54A\uC73C\uBA74 ${man(keep)}\uC774\uC5D0\uC694.${c1 && c2 ? ` \uBC14\uAE65\uCABD \uC791\uC740 \uD654\uBA74\uB9CC \uAE68\uC84C\uC73C\uBA74 ${man(c1)} ~ ${man(c2)}\uC774\uC5D0\uC694.` : ""}` },
      "phone-battery": one(battery)
    }
  }));
  var unit = (n) => ({ min: 9e4, max: n, note: `\uBC30\uD130\uB9AC\uB9CC \uBC14\uAFB8\uBA74 ${man(9e4)}, \uD55C\uCABD\uC744 \uD1B5\uC9F8\uB85C \uBC14\uAFB8\uBA74 ${man(n)}\uC774\uC5D0\uC694.` });
  var MODELS = [
    ...iphones("iphone-new", [
      ["18-pro-max", 751, 195],
      ["18-pro", 669, 195],
      ["17-pro-max", 751, 195],
      ["17-pro", 669, 195],
      ["17", 669, 158],
      ["17e", 488, 158],
      ["air", 669, 195],
      ["16-pro-max", 711, 195],
      ["16-pro", 638, 195],
      ["16-plus", 638, 158],
      ["16", 547, 158],
      ["16e", 488, 158],
      ["15-pro-max", 667, 158],
      ["15-pro", 605, 158],
      ["15-plus", 605, 158],
      ["15", 516, 158]
    ]),
    ...iphones("iphone-mid", [
      ["14-pro-max", 667, 158],
      ["14-pro", 605, 158],
      ["14-plus", 605, 158],
      ["14", 516, 158],
      ["13-pro-max", 571, 141],
      ["13-pro", 511, 141],
      ["13", 510, 141],
      ["13-mini", 418, 141],
      ["12-pro-max", 571, 141],
      ["12-pro", 511, 141],
      ["12", 511, 141],
      ["12-mini", 418, 141]
    ]),
    ...iphones("iphone-old", [["11-pro-max", 571, 141], ["11", 349, 141], ["xs-max", 571, 141], ["xs", 496, 139], ["xr", 349, 141], ["8-plus", 288, 106], ["8", 268, 106], ["7-plus", 284, 106], ["7", 260, 106], ["se3", 253, 113], ["se2", 253, 113]]),
    ...galaxies("galaxy-s", "", [
      ["s26-ultra", "s948", 352e3, 397e3, 95500],
      ["s26-plus", "s947", 268e3, 315e3, 79e3],
      ["s26", "s942", 203e3, 265e3, 79e3],
      ["s25-ultra", "s938", 322e3, 395e3, 81e3],
      ["s25-plus", "s936", 252e3, 315e3, 76e3],
      ["s25", "s931", 201e3, 264e3, 76e3],
      ["s24-ultra", "s928", 323e3, 396e3, 76e3],
      ["s24-plus", "s926", 254e3, 317e3, 79e3],
      ["s24", "s921", 2e5, 263e3, 76e3],
      ["s23-ultra", "s918", 308e3, 384e3, 79e3],
      ["s23-plus", "s916", 208e3, 275e3, 76e3],
      ["s23", "s911", 198e3, 262e3, 68500],
      ["s22-plus", "s906", 257e3, 346e3, 79500],
      ["s21", "g991", 254e3, 374e3, 69500]
    ]),
    ...galaxies("galaxy-flip", "Z \uD50C\uB9BD", [["flip7", "f766", 414e3, 568e3, 146e3, 129e3, 16e4], ["flip6", "f741", 414e3, 568e3, 149e3, 129e3, 16e4]]),
    ...galaxies("galaxy-fold", "Z \uD3F4\uB4DC", [["fold7", "f966", 802e3, 958e3, 134e3, 132e3, 224e3], ["fold6", "f956", 739e3, 868e3, 135e3, 123e3, 206e3]]),
    ...galaxies("galaxy-a", "", [["a36", "a366", 149e3, 214e3, 63e3], ["a32", "a325", 118e3, 173e3, 69500], ["a15", "a155", 91e3, 131500, 59e3]]),
    { id: "airpods-pro", itemId: "earbuds", brand: "apple", group: "airpods", name: "\uC5D0\uC5B4\uD31F \uD504\uB85C (1\xB72\uC138\uB300)", costs: { "earbuds-one-side": unit(15e4), "earbuds-case": one(15e4) } },
    { id: "airpods-3", itemId: "earbuds", brand: "apple", group: "airpods", name: "\uC5D0\uC5B4\uD31F 3\uC138\uB300", costs: { "earbuds-one-side": unit(136e3), "earbuds-case": one(136e3) } },
    { id: "airpods-2", itemId: "earbuds", brand: "apple", group: "airpods", name: "\uC5D0\uC5B4\uD31F 2\uC138\uB300", costs: { "earbuds-one-side": unit(12e4), "earbuds-case": { min: 112e3, max: 122e3, note: "\uC120\uC73C\uB85C\uB9CC \uCDA9\uC804\uD558\uB294 \uCF00\uC774\uC2A4\uB294 11.2\uB9CC\uC6D0, \uBB34\uC120 \uCDA9\uC804 \uCF00\uC774\uC2A4\uB294 12.2\uB9CC\uC6D0\uC774\uC5D0\uC694." } } },
    { id: "airpods-1", itemId: "earbuds", brand: "apple", group: "airpods", name: "\uC5D0\uC5B4\uD31F 1\uC138\uB300", costs: { "earbuds-one-side": unit(12e4), "earbuds-case": one(11e4) } },
    { id: "buds-3-pro", itemId: "earbuds", brand: "samsung", group: "buds", name: "\uAC24\uB7ED\uC2DC \uBC84\uC9883 \uD504\uB85C", costs: { "earbuds-one-side": one(129e3), "earbuds-case": one(73e3) } },
    { id: "buds-2-pro", itemId: "earbuds", brand: "samsung", group: "buds", name: "\uAC24\uB7ED\uC2DC \uBC84\uC9882 \uD504\uB85C", costs: { "earbuds-one-side": one(97e3) } },
    { id: "buds-2", itemId: "earbuds", brand: "samsung", group: "buds", name: "\uAC24\uB7ED\uC2DC \uBC84\uC9882", costs: { "earbuds-one-side": one(47e3) } }
  ];
  var modelsFor = (itemId, brand) => MODELS.filter((m) => m.itemId === itemId && (brand === "other" || m.brand === brand));
  function groupCost(group, faultId) {
    const cs = MODELS.filter((m) => m.group === group && m.costs[faultId]).map((m) => m.costs[faultId]);
    return cs.length ? { min: Math.min(...cs.map((c) => c.min)), max: Math.max(...cs.map((c) => c.max)) } : void 0;
  }
  var WORDS = [
    [/아이폰/g, " iphone "],
    [/에어팟/g, " airpods "],
    [/갤럭시/g, " galaxy "],
    [/버즈/g, " buds "],
    [/프로/g, " pro "],
    [/맥스/g, " max "],
    [/플러스|\+/g, " plus "],
    [/미니/g, " mini "],
    [/울트라/g, " ultra "],
    [/에어/g, " air "],
    [/폴드/g, " fold "],
    [/플립/g, " flip "],
    [/엣지/g, " edge "],
    [/세대/g, " gen "],
    [/[()·,/_]/g, " "]
  ];
  var hit = (id, group) => ({ model: MODELS.find((m) => m.id === id), group });
  function findPhone(t) {
    const ip = t.match(/iphone\s*(?:(se)\s*(\d)?|(air)|(xs\s*max|xs|xr|x)(?![a-z])|(\d{1,2})(?!\d)\s*(pro\s*max|pro|plus|mini|e(?![a-z])|s(?![a-z]))?)/);
    if (ip) {
      const [, se, gen, air, x, n, v = ""] = ip;
      if (se) return hit(`iphone-se${gen ?? ""}`, "iphone-old");
      if (air) return hit("iphone-air", "iphone-new");
      if (x) return hit(`iphone-${x.replace(/\s+/g, "-").replace("xsmax", "xs-max")}`, "iphone-old");
      const kind = v.replace(/\s+/g, "").replace("promax", "pro-max");
      return hit(`iphone-${n}${kind && !/^[es]$/.test(kind) ? "-" : ""}${kind}`, +n >= 15 ? "iphone-new" : +n >= 12 ? "iphone-mid" : "iphone-old");
    }
    if (/iphone/.test(t)) return null;
    const code = t.match(/sm\s*-?\s*([sagf]\d{3})/)?.[1];
    if (code) {
      const m = MODELS.find((x) => x.codes?.includes(code));
      const g2 = m?.group ?? (/^s|^g99/.test(code) ? "galaxy-s" : /^a/.test(code) ? "galaxy-a" : /^f9/.test(code) ? "galaxy-fold" : /^f7/.test(code) ? "galaxy-flip" : null);
      return g2 ? { model: m, group: g2 } : null;
    }
    const z = t.match(/(fold|flip)\s*(\d)?(?!\d)\s*(fe|ultra|se)?/);
    if (z) return hit(z[3] ? "" : `galaxy-${z[1]}${z[2] ?? ""}`, `galaxy-${z[1]}`);
    const g = t.match(/(?:^|[^a-z0-9])([sa])\s*(\d{2})(?![\da-df-z])\s*(ultra|plus|fe|edge|[es](?![a-z]))?/);
    return g ? hit(`galaxy-${g[1]}${g[2]}${g[3] ? `-${g[3]}` : ""}`, `galaxy-${g[1]}`) : null;
  }
  function findEarbuds(t) {
    const a = t.match(/airpods\s*(pro|max)?\s*(\d)?/);
    if (a) return a[1] === "max" ? null : a[1] ? hit(+(a[2] ?? 2) <= 2 ? "airpods-pro" : "", "airpods") : hit(`airpods-${a[2] ?? ""}`, "airpods");
    const b = t.match(/buds\s*(\d)?\s*(pro|fe|plus|live)?/);
    return b ? hit(`buds-${b[1] ?? ""}${b[2] ? `-${b[2]}` : ""}`, "buds") : null;
  }
  function findModel(itemId, text, brand) {
    if (!text?.trim() || !DEFAULT_GROUP[itemId]) return null;
    const named = matchBrand(text), maker = named === "other" ? brand : named;
    if (maker !== "other" && maker !== "apple" && maker !== "samsung") return null;
    let t = text.toLowerCase();
    for (const [re, to] of WORDS) t = t.replace(re, to);
    t = t.replace(/\s+/g, " ").trim();
    if (itemId === "smartphone" && maker === "apple" && !/iphone/.test(t)) t = `iphone ${t.replace(/^(애플|apple)\s*/, "")}`;
    return itemId === "smartphone" ? findPhone(t) : findEarbuds(t);
  }

  // app/src/data/faults.ts
  var SWAP = { when: "\uC9C1\uC811 \uAC08\uBA74", at: "\uC9C1\uC811 \uAC08 \uB54C" };
  var lgPart = (code) => `https://www.lge.co.kr/care-accessories/front-load-washer/${code}`;
  var COST_SOURCE = "\uC5B4\uB9BC\uD55C \uAC12 (\uACF5\uC2DD \uAC00\uACA9\uC774 \uC544\uB2C8\uC5D0\uC694)";
  var COST_DATE = "2026-12-29";
  var ITEMS = [
    { id: "earbuds", category: "appliance", name: "\uBB34\uC120 \uC774\uC5B4\uD3F0", newPriceMin: 5e4, newPriceMax: 25e4 },
    { id: "kettle", category: "appliance", name: "\uC804\uAE30\uD3EC\uD2B8", newPriceMin: 2e4, newPriceMax: 6e4 },
    { id: "microwave", category: "appliance", name: "\uC804\uC790\uB808\uC778\uC9C0", newPriceMin: 9e4, newPriceMax: 25e4 },
    { id: "hairdryer", category: "appliance", name: "\uB4DC\uB77C\uC774\uAE30", newPriceMin: 2e4, newPriceMax: 15e4 },
    { id: "vacuum", category: "appliance", name: "\uBB34\uC120 \uCCAD\uC18C\uAE30", newPriceMin: 15e4, newPriceMax: 7e5 },
    { id: "smartphone", category: "appliance", name: "\uD734\uB300\uD3F0", newPriceMin: 319e3, newPriceMax: 15e5 },
    { id: "rice_cooker", category: "appliance", name: "\uC804\uAE30\uBC25\uC1A5", newPriceMin: 6e4, newPriceMax: 4e5 },
    { id: "fan", category: "appliance", name: "\uC120\uD48D\uAE30", newPriceMin: 3e4, newPriceMax: 15e4 },
    { id: "airfryer", category: "appliance", name: "\uC5D0\uC5B4\uD504\uB77C\uC774\uC5B4", newPriceMin: 4e4, newPriceMax: 25e4 },
    { id: "heating_pad", category: "appliance", name: "\uC804\uAE30\uC7A5\uD310\xB7\uC804\uAE30\uC694", newPriceMin: 3e4, newPriceMax: 2e5 },
    { id: "humidifier", category: "appliance", name: "\uAC00\uC2B5\uAE30", newPriceMin: 3e4, newPriceMax: 2e5 },
    { id: "padding", category: "clothing", name: "\uD328\uB529\xB7\uC810\uD37C", newPriceMin: 8e4, newPriceMax: 4e5 },
    { id: "jeans", category: "clothing", name: "\uCCAD\uBC14\uC9C0\xB7\uBC14\uC9C0", newPriceMin: 3e4, newPriceMax: 15e4 },
    { id: "shirt", category: "clothing", name: "\uC154\uCE20\xB7\uB2C8\uD2B8", newPriceMin: 2e4, newPriceMax: 12e4 },
    { id: "sneakers", category: "clothing", name: "\uC6B4\uB3D9\uD654", newPriceMin: 6e4, newPriceMax: 25e4 },
    { id: "dress_shoes", category: "clothing", name: "\uAD6C\uB450", newPriceMin: 8e4, newPriceMax: 4e5 },
    { id: "bag", category: "clothing", name: "\uAC00\uBC29", newPriceMin: 4e4, newPriceMax: 3e5 }
  ];
  var SOOMGO = "\uC228\uACE0 \uAC00\uC804 \uC218\uB9AC \uACAC\uC801 \uD3C9\uADE0 6\uB9CC\uC6D0 (4\uB9CC~10\uB9CC\uC6D0) \uAE30\uC900";
  var WASH = "\uC138\uD0C1\uD2B9\uACF5\uB300\xB7\uAE08\uAC15\uC81C\uD654 \uB4F1 \uC218\uC120 \uAC00\uACA9\uD45C \uAE30\uC900";
  var SHOES = "\uC138\uD0C1\uD2B9\uACF5\uB300\xB7\uAE08\uAC15\uC81C\uD654 \uC2E0\uBC1C \uC218\uC120 \uAC00\uACA9\uD45C \uAE30\uC900";
  var CUCHEN = "\uC804\uAE30\uBC25\uC1A5 \uC218\uB9AC\uBE44\uB97C \uC815\uB9AC\uD55C \uAE00 \uAE30\uC900 (\uACF5\uC2DD \uAC00\uACA9 \uC544\uB2D8)";
  var ELEC = "\uC804\uAE30 \uC81C\uD488 \uB0B4\uBD80 \uBD84\uD574\uB294 \uAC10\uC804\xB7\uD654\uC7AC \uC704\uD5D8\uC774 \uC788\uC5B4\uC694. \uC804\uBB38\uAC00\uC5D0\uAC8C \uB9E1\uAE30\uC138\uC694.";
  var FAULTS = [
    // 무선 이어폰
    { id: "earbuds-one-side", itemId: "earbuds", name: "\uD55C\uCABD \uC720\uB2DB \uBC30\uD130\uB9AC\xB7\uC2A4\uD53C\uCEE4 \uACE0\uC7A5", symptoms: ["\uD55C\uCABD\uB9CC \uC548 \uB4E4\uB9BC", "\uD55C\uCABD \uC18C\uB9AC \uC791\uC74C"], check: "\uCF00\uC774\uC2A4\uC5D0 \uB123\uACE0 \uCD08\uAE30\uD654(\uD398\uC5B4\uB9C1 \uC7AC\uC124\uC815)\uD574\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", diy: "pro", repairMin: 47e3, repairMax: 129e3, costSource: "\uAC24\uB7ED\uC2DC \uBC84\uC988 \uC218\uB9AC\uBE44\uB97C \uC815\uB9AC\uD55C \uAE00 \uAE30\uC900 (\uACF5\uC2DD \uD655\uC778 \uC804)" },
    { id: "earbuds-mesh", itemId: "earbuds", name: "\uC2A4\uD53C\uCEE4\uB9DD \uC774\uBB3C\uC9C8 \uB9C9\uD798", symptoms: ["\uC18C\uB9AC \uC791\uC74C", "\uBA39\uBA39\uD568"], check: "\uC2A4\uD53C\uCEE4\uB9DD\uC5D0 \uADC0\uC9C0\xB7\uBA3C\uC9C0\uAC00 \uBCF4\uC774\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 1e4, supplies: ["\uC774\uC5B4\uD3F0 \uCCAD\uC18C \uD0A4\uD2B8", "\uBD80\uB4DC\uB7EC\uC6B4 \uC194", "\uC54C\uCF54\uC62C \uC19C"] },
    { id: "earbuds-case", itemId: "earbuds", name: "\uCDA9\uC804 \uCF00\uC774\uC2A4 \uC811\uC810 \uBD88\uB7C9", symptoms: ["\uCDA9\uC804 \uC548 \uB428", "\uCF00\uC774\uC2A4 \uBD88 \uC548 \uB4E4\uC5B4\uC634"], check: "\uCF00\uC774\uC2A4 \uC548\uCABD \uAE08\uC18D \uC811\uC810\uC744 \uB9C8\uB978 \uBA74\uBD09\uC73C\uB85C \uB2E6\uC544 \uBCF4\uAE30", diy: "easy", repairMin: 0, repairMax: 5e3, costSource: "\uAC24\uB7ED\uC2DC \uBC84\uC988 \uC218\uB9AC\uBE44\uB97C \uC815\uB9AC\uD55C \uAE00 \uAE30\uC900 (\uACF5\uC2DD \uD655\uC778 \uC804)", more: { label: "\uADF8\uB798\uB3C4 \uC548 \uB3FC\uC11C \uCF00\uC774\uC2A4\uB97C \uBC14\uAFB8\uBA74", min: 73e3, max: 73e3 }, supplies: ["\uBA74\uBD09", "\uBB34\uC218 \uC54C\uCF54\uC62C"] },
    // 전기포트
    { id: "kettle-switch", itemId: "kettle", name: "\uC804\uC6D0 \uC2A4\uC704\uCE58 \uACE0\uC7A5", symptoms: ["\uC2A4\uC704\uCE58 \uC548 \uB20C\uB9BC", "\uC804\uC6D0 \uC548 \uCF1C\uC9D0"], check: "\uB2E4\uB978 \uCF58\uC13C\uD2B8\uC5D0 \uAF42\uC544\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 5e4, safety: ELEC },
    { id: "kettle-scale", itemId: "kettle", name: "\uBB3C\uB54C(\uC11D\uD68C) \uC313\uC784", symptoms: ["\uC18C\uC74C", "\uB2A6\uAC8C \uB053\uC74C", "\uD558\uC580 \uAC00\uB8E8"], check: "\uB0B4\uBD80 \uBC14\uB2E5\uC5D0 \uD558\uC580 \uBB3C\uB54C\uAC00 \uC788\uB294\uC9C0 \uD655\uC778 (\uAD6C\uC5F0\uC0B0 \uC138\uCC99)", diy: "easy", repairMin: 0, repairMax: 3e3, supplies: ["\uAD6C\uC5F0\uC0B0"] },
    { id: "kettle-leak", itemId: "kettle", name: "\uBC14\uB2E5 \uB204\uC218", symptoms: ["\uBB3C \uC0D8", "\uBC14\uB2E5 \uC816\uC74C"], check: "\uBB3C\uC744 \uB123\uACE0 \uD734\uC9C0 \uC704\uC5D0 \uC62C\uB824 \uC5B4\uB514\uC11C \uC0C8\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 5e4, safety: ELEC },
    // 전자레인지
    { id: "microwave-magnetron", itemId: "microwave", name: "\uB9C8\uADF8\uB124\uD2B8\uB860 \uACE0\uC7A5", symptoms: ["\uC548 \uB370\uC6CC\uC9D0", "\uB3CC\uC544\uAC00\uB294\uB370 \uC548 \uB728\uAC70\uC6C0"], check: "\uBB3C \uD55C \uCEF5\uC744 1\uBD84 \uB3CC\uB824 \uC628\uB3C4\uAC00 \uC624\uB974\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 8e4, repairMax: 15e4, costSource: "\uC218\uB9AC \uD6C4\uAE30(10\uB9CC\uC6D0\uB300)\uC640 \uC228\uACE0 \uACAC\uC801 \uAE30\uC900", safety: "\uC804\uC790\uB808\uC778\uC9C0 \uB0B4\uBD80\uC5D0\uB294 \uC804\uC6D0\uC744 \uAEBC\uB3C4 \uACE0\uC804\uC555\uC774 \uB0A8\uC544 \uC788\uC5B4\uC694. \uC808\uB300 \uBD84\uD574\uD558\uC9C0 \uB9C8\uC138\uC694." },
    { id: "microwave-turntable", itemId: "microwave", name: "\uD68C\uC804 \uC811\uC2DC \uBAA8\uD130\xB7\uB864\uB7EC \uACE0\uC7A5", symptoms: ["\uC811\uC2DC \uC548 \uB3CE", "\uB35C\uCEF9\uAC70\uB9BC"], check: "\uC811\uC2DC\uC640 \uB864\uB7EC\uB97C \uBE7C\uC11C \uB2E4\uC2DC \uB07C\uC6CC \uBCF4\uAE30", diy: "easy", repairMin: 0, repairMax: 2e4, costSource: SOOMGO, more: { label: "\uB9E1\uACA8\uC11C \uBAA8\uD130\uB97C \uBC14\uAFB8\uBA74", min: 4e4, max: 8e4 }, supplies: ["\uC804\uC790\uB808\uC778\uC9C0 \uD68C\uC804 \uB864\uB7EC \uB9C1", "\uC804\uC790\uB808\uC778\uC9C0 \uD68C\uC804 \uC811\uC2DC"] },
    { id: "microwave-door", itemId: "microwave", name: "\uBB38 \uC2A4\uC704\uCE58(\uB3C4\uC5B4 \uB798\uCE58) \uACE0\uC7A5", symptoms: ["\uC791\uB3D9 \uC548 \uD568", "\uBB38 \uB2EB\uC544\uB3C4 \uC2DC\uC791 \uC548 \uB428"], check: "\uBB38\uC744 \uC138\uAC8C \uB2EB\uC558\uC744 \uB54C\uB9CC \uC791\uB3D9\uD558\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 5e4, repairMax: 11e4, costSource: "\uC804\uC790\uB808\uC778\uC9C0 \uBB38 \uAD50\uCCB4 \uC548\uB0B4(8\uB9CC\uC6D0)\uC640 \uC228\uACE0 \uACAC\uC801 \uAE30\uC900", safety: ELEC },
    // 드라이기
    { id: "hairdryer-cord", itemId: "hairdryer", name: "\uC804\uC120 \uB2E8\uC120", symptoms: ["\uAC00\uB054 \uAEBC\uC9D0", "\uC120 \uC6C0\uC9C1\uC774\uBA74 \uCF1C\uC9D0"], check: "\uC120\uC744 \uAD6C\uBD80\uB9B4 \uB54C \uAEBC\uC9C0\uB294\uC9C0 \uD655\uC778 (\uD655\uC778 \uD6C4 \uBC14\uB85C \uC0AC\uC6A9 \uC911\uC9C0)", diy: "pro", repairMin: 2e4, repairMax: 5e4, costSource: "\uB4DC\uB77C\uC774\uAE30 \uC804\uC120 \uC218\uB9AC \uC0AC\uB840 (1\uB9CC~5\uB9CC\uC6D0) \uAE30\uC900", safety: ELEC },
    { id: "hairdryer-filter", itemId: "hairdryer", name: "\uD761\uC785\uAD6C \uD544\uD130 \uBA3C\uC9C0 \uB9C9\uD798", symptoms: ["\uB728\uAC70\uC6B4 \uB0C4\uC0C8", "\uBC14\uB78C \uC57D\uD568", "\uC790\uB3D9 \uAEBC\uC9D0"], check: "\uB4A4\uCABD \uD761\uC785\uAD6C\uC5D0 \uBA3C\uC9C0\uAC00 \uC313\uC600\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 0, supplies: ["\uBD80\uB4DC\uB7EC\uC6B4 \uC194"] },
    { id: "hairdryer-heater", itemId: "hairdryer", name: "\uD788\uD130 \uC5F4\uC120 \uACE0\uC7A5", symptoms: ["\uCC2C\uBC14\uB78C\uB9CC \uB098\uC634"], check: "\uC628\uB3C4 \uBC84\uD2BC\uC744 \uBC14\uAFD4\uB3C4 \uCC2C\uBC14\uB78C\uC778\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 1e5, costSource: "\uB4DC\uB77C\uC774\uAE30 \uD68C\uC0AC \uAD50\uCCB4 \uC548\uB0B4(8\uB9CC~9.9\uB9CC\uC6D0) \uAE30\uC900", safety: ELEC },
    // 무선 청소기
    { id: "vacuum-battery", itemId: "vacuum", name: "\uBC30\uD130\uB9AC \uC218\uBA85 \uC800\uD558", symptoms: ["\uAE08\uBC29 \uAEBC\uC9D0", "\uC0AC\uC6A9 \uC2DC\uAC04 \uC9E7\uC74C"], check: "\uC644\uCDA9 \uD6C4 \uC0AC\uC6A9 \uC2DC\uAC04\uC774 \uCC98\uC74C\uBCF4\uB2E4 \uC808\uBC18 \uC774\uD558\uC778\uC9C0 \uD655\uC778", diy: "easy", repairMin: 129e3, repairMax: 16e4, costSource: "LG\xB7\uC0BC\uC131\xB7\uB2E4\uC774\uC2A8 \uBC30\uD130\uB9AC \uD310\uB9E4\uAC00 (2026-11-26 \uAE30\uC900)", supplies: ["\uBB34\uC120\uCCAD\uC18C\uAE30 \uD638\uD658 \uBC30\uD130\uB9AC"] },
    { id: "vacuum-brush", itemId: "vacuum", name: "\uBE0C\uB7EC\uC2DC \uBA38\uB9AC\uCE74\uB77D \uC5C9\uD0B4", symptoms: ["\uBE0C\uB7EC\uC2DC \uC548 \uB3CE", "\uD761\uC785 \uC57D\uD568"], check: "\uD5E4\uB4DC\uB97C \uBD84\uB9AC\uD574 \uBE0C\uB7EC\uC2DC\uC5D0 \uBA38\uB9AC\uCE74\uB77D\uC774 \uAC10\uACBC\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 0, costSource: "\uC0BC\uC131\xB7LG \uACF5\uC2DD \uBD80\uD488 \uD310\uB9E4\uAC00 (2026-12-23 \uD655\uC778)", more: { label: "\uD761\uC785\uAD6C\uB97C \uD1B5\uC9F8\uB85C \uBC14\uAFB8\uBA74", min: 3e4, max: 152e3 }, supplies: ["\uAC00\uC704", "\uCCAD\uC18C\uAE30 \uBE0C\uB7EC\uC2DC \uAD50\uCCB4\uC6A9"] },
    { id: "vacuum-filter", itemId: "vacuum", name: "\uD544\uD130 \uB9C9\uD798", symptoms: ["\uD761\uC785 \uC57D\uD568", "\uC18C\uC74C \uD07C", "\uC774\uC0C1\uD55C \uC18C\uB9AC"], check: "\uBA3C\uC9C0\uD1B5 \uD544\uD130\uB97C \uBE7C\uC11C \uBB3C\uC138\uCC99 \uD6C4 \uC644\uC804\uD788 \uB9D0\uB9AC\uAE30", diy: "easy", repairMin: 0, repairMax: 0, costSource: "LG\uC804\uC790 \uACF5\uC2DD \uD544\uD130 \uD310\uB9E4\uAC00 (2026-12-23 \uD655\uC778)", more: { label: "LG\uC804\uC790 \uC0C8 \uD544\uD130\uB97C \uC0AC\uBA74", min: 33300, max: 33300 }, supplies: ["\uBB34\uC120\uCCAD\uC18C\uAE30 \uD544\uD130 \uAD50\uCCB4\uC6A9"] },
    // 휴대폰
    { id: "phone-screen", itemId: "smartphone", name: "\uD654\uBA74(\uC561\uC815) \uAE68\uC9D0", symptoms: ["\uD654\uBA74 \uAE68\uC9D0", "\uAE08 \uAC10", "\uD130\uCE58 \uC548 \uB428"], check: "\uD654\uBA74\uC5D0 \uAE08\uC774 \uAC14\uAC70\uB098 \uD130\uCE58\uAC00 \uC548 \uB418\uB294 \uACF3\uC774 \uC788\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 198e3, repairMax: 397e3 },
    { id: "phone-battery", itemId: "smartphone", name: "\uBC30\uD130\uB9AC \uC218\uBA85 \uC800\uD558", symptoms: ["\uAE08\uBC29 \uAEBC\uC9D0", "\uBC30\uD130\uB9AC \uBE68\uB9AC \uB2F3\uC74C", "\uB728\uAC70\uC6CC\uC9D0"], check: "\uC124\uC815\uC758 \uBC30\uD130\uB9AC \uBA54\uB274\uC5D0\uC11C \uBC30\uD130\uB9AC \uC0C1\uD0DC(\uC131\uB2A5)\uAC00 80% \uC544\uB798\uC778\uC9C0 \uD655\uC778", diy: "pro", repairMin: 68500, repairMax: 95500, safety: "\uBC30\uD130\uB9AC\uAC00 \uBD80\uD480\uC5C8\uC73C\uBA74 \uBC14\uB85C \uC4F0\uC9C0 \uB9D0\uACE0 \uC11C\uBE44\uC2A4\uC13C\uD130\uC5D0 \uAC00\uC838\uAC00\uC138\uC694. \uB204\uB974\uAC70\uB098 \uB72F\uC9C0 \uB9C8\uC138\uC694." },
    { id: "phone-port", itemId: "smartphone", name: "\uCDA9\uC804 \uB2E8\uC790 \uBA3C\uC9C0 \uB9C9\uD798", symptoms: ["\uCDA9\uC804 \uC548 \uB428", "\uC120 \uD754\uB4E4\uBA74 \uCDA9\uC804\uB428"], check: "\uCDA9\uC804 \uAD6C\uBA4D \uC548\uC5D0 \uBA3C\uC9C0\uAC00 \uC788\uB294\uC9C0 \uBD88\uBE5B\uC73C\uB85C \uBE44\uCDB0 \uBCF4\uAE30 (\uD540\xB7\uC1E0\uBD99\uC774\uB85C \uC464\uC2DC\uC9C0 \uB9C8\uC138\uC694)", diy: "easy", repairMin: 0, repairMax: 5e3, costSource: "\uD734\uB300\uD3F0 \uCDA9\uC804 \uB2E8\uC790 \uC218\uB9AC\uBE44\uB97C \uC815\uB9AC\uD55C \uAE00 \uAE30\uC900 (\uACF5\uC2DD \uD655\uC778 \uC804)", more: { label: "\uB9E1\uACA8\uC11C \uCDA9\uC804 \uB2E8\uC790\uB97C \uBC14\uAFB8\uBA74", min: 5e4, max: 9e4 }, supplies: ["\uD734\uB300\uD3F0 \uCDA9\uC804\uB2E8\uC790 \uCCAD\uC18C \uC194"] },
    // 전기밥솥
    { id: "rice-gasket", itemId: "rice_cooker", name: "\uB69C\uAED1 \uACE0\uBB34\uD328\uD0B9 \uB0A1\uC74C", symptoms: ["\uAE40 \uC0D8", "\uB69C\uAED1\uC5D0\uC11C \uAE40 \uB098\uC634", "\uBC25 \uC124\uC775\uC74C"], check: "\uB69C\uAED1 \uC548\uCABD \uACE0\uBB34\uD328\uD0B9\uC774 \uB531\uB531\uD558\uAC70\uB098 \uCC22\uC5B4\uC84C\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 5e3, repairMax: 2e4, supplies: ["\uBC25\uC1A5 \uACE0\uBB34\uD328\uD0B9"] },
    { id: "rice-pot", itemId: "rice_cooker", name: "\uB0B4\uC1A5 \uCF54\uD305 \uBC97\uACA8\uC9D0", symptoms: ["\uBC25 \uB20C\uC5B4\uBD99\uC74C", "\uCF54\uD305 \uBC97\uACA8\uC9D0"], check: "\uB0B4\uC1A5 \uBC14\uB2E5\uC5D0 \uCF54\uD305\uC774 \uBC97\uACA8\uC9C4 \uACF3\uC774 \uC788\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 3e4, repairMax: 115e3, costSource: "\uAC00\uC7A5 \uBE44\uC2FC \uAC12\uC740 \uCFE0\uCFE0 \uACF5\uC2DD \uB0B4\uC1A5 \uD310\uB9E4\uAC00 (2026-12-23 \uD655\uC778)", supplies: ["\uBC25\uC1A5 \uB0B4\uC1A5"] },
    { id: "rice-heater", itemId: "rice_cooker", name: "\uAC00\uC5F4 \uBD80\uD488\xB7\uC13C\uC11C \uACE0\uC7A5", symptoms: ["\uBC25 \uC548 \uB428", "\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uC5D0\uB7EC \uD45C\uC2DC"], check: "\uD654\uBA74\uC5D0 \uC5D0\uB7EC \uBC88\uD638\uAC00 \uB728\uBA74 \uC801\uC5B4 \uB450\uAE30 (\uC11C\uBE44\uC2A4\uC13C\uD130\uC5D0 \uC54C\uB824 \uC8FC\uC138\uC694)", diy: "pro", repairMin: 5e4, repairMax: 2e5, costSource: CUCHEN, safety: ELEC },
    // 선풍기
    { id: "fan-motor", itemId: "fan", name: "\uBAA8\uD130 \uCD95 \uBED1\uBED1\uD568\xB7\uBAA8\uD130 \uACE0\uC7A5", symptoms: ["\uB0A0\uAC1C \uB290\uB9BC", "\uC548 \uB3CC\uC544\uAC10", "\uD0C4 \uB0C4\uC0C8"], check: "\uC804\uC6D0\uC744 \uBF51\uACE0 \uB0A0\uAC1C\uB97C \uC190\uC73C\uB85C \uB3CC\uB824 \uBED1\uBED1\uD55C\uC9C0 \uD655\uC778 (\uD0C4 \uB0C4\uC0C8\uAC00 \uB098\uBA74 \uBC14\uB85C \uC0AC\uC6A9 \uC911\uC9C0)", diy: "pro", repairMin: 3e4, repairMax: 6e4, safety: ELEC },
    { id: "fan-swing", itemId: "fan", name: "\uD68C\uC804(\uC88C\uC6B0) \uC548 \uB428", symptoms: ["\uD68C\uC804 \uC548 \uB428", "\uACE0\uAC1C \uC548 \uB3CC\uC544\uAC10"], check: "\uD68C\uC804 \uBC84\uD2BC\uC774\uB098 \uBA38\uB9AC \uC704 \uD68C\uC804 \uC190\uC7A1\uC774\uAC00 \uB20C\uB824 \uC788\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 3e4, repairMax: 5e4 },
    { id: "fan-blade", itemId: "fan", name: "\uB0A0\uAC1C \uD754\uB4E4\uB9BC\xB7\uAE08 \uAC10", symptoms: ["\uC18C\uC74C", "\uB35C\uB35C\uAC70\uB9BC", "\uD754\uB4E4\uB9BC"], check: "\uB0A0\uAC1C \uACE0\uC815 \uCEA1\uC744 \uB05D\uAE4C\uC9C0 \uC870\uC600\uB294\uC9C0, \uB0A0\uAC1C\uC5D0 \uAE08\uC774 \uAC14\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 5e3, repairMax: 15e3, costSource: "\uC0BC\uC131 \uACF5\uC2DD \uC120\uD48D\uAE30 \uB0A0\uAC1C \uD310\uB9E4\uAC00(9,000\uC6D0) \uAE30\uC900", supplies: ["\uC120\uD48D\uAE30 \uB0A0\uAC1C"] },
    // 에어프라이어
    { id: "airfryer-basket", itemId: "airfryer", name: "\uBC14\uC2A4\uCF13 \uCF54\uD305 \uBC97\uACA8\uC9D0", symptoms: ["\uCF54\uD305 \uBC97\uACA8\uC9D0", "\uC74C\uC2DD \uB20C\uC5B4\uBD99\uC74C"], check: "\uBC14\uC2A4\uCF13 \uBC14\uB2E5 \uCF54\uD305\uC774 \uBC97\uACA8\uC838 \uC1E0\uAC00 \uBCF4\uC774\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 2e4, repairMax: 6e4, supplies: ["\uC5D0\uC5B4\uD504\uB77C\uC774\uC5B4 \uBC14\uC2A4\uCF13"] },
    { id: "airfryer-heater", itemId: "airfryer", name: "\uC5F4\uC120 \uACE0\uC7A5", symptoms: ["\uC548 \uB728\uAC70\uC6C0", "\uC548 \uC775\uC74C"], check: "5\uBD84 \uC608\uC5F4\uD55C \uB4A4\uC5D0\uB3C4 \uC548\uCABD\uC774 \uB530\uB73B\uD574\uC9C0\uC9C0 \uC54A\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 4e4, repairMax: 1e5, costSource: SOOMGO, safety: ELEC },
    { id: "airfryer-power", itemId: "airfryer", name: "\uC804\uC6D0\xB7\uD0C0\uC774\uBA38 \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uD0C0\uC774\uBA38 \uC548 \uB3CC\uC544\uAC10"], check: "\uBC14\uC2A4\uCF13\uC744 \uB05D\uAE4C\uC9C0 \uBC00\uC5B4 \uB123\uC5C8\uB294\uC9C0 \uD655\uC778 (\uB35C \uB4E4\uC5B4\uAC00\uBA74 \uC548 \uCF1C\uC838\uC694)", diy: "pro", repairMin: 3e4, repairMax: 6e4, safety: ELEC },
    // 전기장판·전기요
    { id: "heat-controller", itemId: "heating_pad", name: "\uC628\uB3C4\uC870\uC808\uAE30 \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uC628\uB3C4 \uC870\uC808 \uC548 \uB428", "\uBD88 \uC548 \uB4E4\uC5B4\uC634"], check: "\uC870\uC808\uAE30\uB97C \uC7A5\uD310 \uC5F0\uACB0 \uBD80\uBD84\uC5D0 \uB05D\uAE4C\uC9C0 \uAF42\uC558\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 2e4, repairMax: 5e4, safety: "\uAC19\uC740 \uD68C\uC0AC\xB7\uAC19\uC740 \uBAA8\uB378\uC758 \uC815\uD488 \uC870\uC808\uAE30\uB9CC \uC4F0\uC138\uC694. \uB9DE\uC9C0 \uC54A\uB294 \uC870\uC808\uAE30\uB294 \uBD88\uC774 \uB0A0 \uC218 \uC788\uC5B4\uC694.", supplies: ["\uC804\uAE30\uC7A5\uD310 \uC628\uB3C4\uC870\uC808\uAE30"] },
    { id: "heat-wire", itemId: "heating_pad", name: "\uC5F4\uC120 \uB04A\uC5B4\uC9D0", symptoms: ["\uD55C\uCABD\uB9CC \uB530\uB73B\uD568", "\uC77C\uBD80 \uCC28\uAC00\uC6C0", "\uD0C4 \uB0C4\uC0C8"], check: "\uD0C4 \uC790\uAD6D\uC774\uB098 \uB0C4\uC0C8\uAC00 \uC788\uB294\uC9C0 \uB208\uC73C\uB85C\uB9CC \uD655\uC778\uD558\uACE0, \uC788\uC73C\uBA74 \uBC14\uB85C \uCF54\uB4DC\uB97C \uBF51\uAE30", diy: "pro", repairMin: 4e4, repairMax: 1e5, safety: "\uC5F4\uC120\uC774 \uB04A\uC5B4\uC9C4 \uC7A5\uD310\uC740 \uBD88\uC774 \uB0A0 \uC218 \uC788\uC5B4\uC694. \uC9C1\uC811 \uACE0\uCE58\uC9C0 \uB9D0\uACE0 \uBC14\uB85C \uC0AC\uC6A9\uC744 \uBA48\uCD94\uC138\uC694." },
    { id: "heat-cover", itemId: "heating_pad", name: "\uCEE4\uBC84 \uCC22\uC5B4\uC9D0\xB7\uC5BC\uB8E9", symptoms: ["\uCEE4\uBC84 \uCC22\uC5B4\uC9D0", "\uC5BC\uB8E9"], check: "\uAC89 \uCEE4\uBC84\uB9CC \uC0C1\uD588\uB294\uC9C0, \uC548\uCABD \uC5F4\uC120\uC774 \uBCF4\uC774\uB294\uC9C0 \uD655\uC778 (\uC5F4\uC120\uC774 \uBCF4\uC774\uBA74 \uC0AC\uC6A9 \uC911\uC9C0)", diy: "easy", repairMin: 1e4, repairMax: 4e4, supplies: ["\uC804\uAE30\uC7A5\uD310 \uCEE4\uBC84"] },
    // 가습기
    { id: "humid-scale", itemId: "humidifier", name: "\uBB3C\uB54C\xB7\uBB3C\uACF0\uD321\uC774", symptoms: ["\uBD84\uBB34 \uC57D\uD568", "\uB0C4\uC0C8", "\uD558\uC580 \uAC00\uB8E8"], check: "\uBB3C\uD1B5\uACFC \uC9C4\uB3D9\uD310\uC5D0 \uD558\uC580 \uBB3C\uB54C\uB098 \uBB3C\uACF0\uD321\uC774\uAC00 \uC788\uB294\uC9C0 \uD655\uC778 (\uAD6C\uC5F0\uC0B0 \uC138\uCC99)", diy: "easy", repairMin: 0, repairMax: 5e3, supplies: ["\uAD6C\uC5F0\uC0B0", "\uAC00\uC2B5\uAE30 \uCCAD\uC18C \uC194"] },
    { id: "humid-transducer", itemId: "humidifier", name: "\uC9C4\uB3D9\uC790(\uCD08\uC74C\uD30C\uD310) \uACE0\uC7A5", symptoms: ["\uBD84\uBB34 \uC548 \uB428", "\uAE40 \uC548 \uB098\uC634"], check: "\uBB3C\uC774 \uCDA9\uBD84\uD55C\uB370\uB3C4 \uAE40\uC774 \uC804\uD600 \uC548 \uB098\uC624\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 3e4, repairMax: 5e4, safety: "\uAC08\uC544 \uB07C\uC6B8 \uB54C\uB294 \uAF2D \uC804\uC6D0 \uCF54\uB4DC\uB97C \uBF51\uACE0 \uBB3C\uC744 \uBE44\uC6B4 \uB4A4\uC5D0 \uD558\uC138\uC694.", supplies: ["\uAC00\uC2B5\uAE30 \uC9C4\uB3D9\uC790"] },
    { id: "humid-power", itemId: "humidifier", name: "\uC804\uC6D0\xB7\uBB3C \uAC10\uC9C0 \uC13C\uC11C \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uBD88 \uAE5C\uBE61\uC784"], check: "\uBB3C\uD1B5\uC744 \uB05D\uAE4C\uC9C0 \uB07C\uC6E0\uB294\uC9C0, \uBB3C\uC774 \uCDA9\uBD84\uD55C\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 6e4, safety: ELEC },
    // 패딩
    { id: "padding-zipper-slider", itemId: "padding", name: "\uC9C0\uD37C \uC2AC\uB77C\uC774\uB354(\uACE0\uB9AC) \uBC8C\uC5B4\uC9D0", symptoms: ["\uC9C0\uD37C \uC62C\uB824\uB3C4 \uBC8C\uC5B4\uC9D0"], check: "\uC2AC\uB77C\uC774\uB354 \uC591\uC606\uC744 \uD39C\uCE58\uB85C \uC0B4\uC9DD \uC870\uC5EC \uBCF4\uAE30", diy: "easy", repairMin: 5e3, repairMax: 1e4, costSource: WASH, supplies: ["\uB871\uB178\uC988 \uD39C\uCE58", "\uC9C0\uD37C \uC2AC\uB77C\uC774\uB354 \uAD50\uCCB4 \uD0A4\uD2B8"] },
    { id: "padding-zipper-full", itemId: "padding", name: "\uC9C0\uD37C \uC804\uCCB4 \uAD50\uCCB4 \uD544\uC694", symptoms: ["\uC774\uAC00 \uBE60\uC9D0", "\uC9C0\uD37C \uB04A\uC5B4\uC9D0"], check: "\uC9C0\uD37C \uC774\uBE68\uC774 \uBE60\uC9C0\uAC70\uB098 \uBD80\uB7EC\uC84C\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 25e3, repairMax: 4e4, costSource: WASH },
    { id: "padding-tear", itemId: "padding", name: "\uAC89\uAC10 \uCC22\uC5B4\uC9D0\xB7\uD138 \uBE60\uC9D0", symptoms: ["\uAD6C\uBA4D", "\uD138 \uBE60\uC9D0"], check: "\uCC22\uC5B4\uC9C4 \uAE38\uC774\uAC00 3cm \uC774\uD558\uBA74 \uC218\uC120 \uD328\uCE58\uB97C \uBD99\uC5EC \uBCF4\uAE30", diy: "easy", repairMin: 3e3, repairMax: 1e4, costSource: WASH, more: { label: "\uB9E1\uAE30\uBA74", min: 15e3, max: 25e3 }, supplies: ["\uD328\uB529 \uC218\uC120 \uD328\uCE58", "\uB2E4\uB9AC\uBBF8 \uC811\uCC29 \uD328\uCE58"] },
    // 청바지
    { id: "jeans-knee", itemId: "jeans", name: "\uBB34\uB98E\xB7\uD5C8\uBC85\uC9C0 \uAD6C\uBA4D", symptoms: ["\uAD6C\uBA4D", "\uD574\uC9D0"], check: "\uAD6C\uBA4D \uC8FC\uBCC0 \uC6D0\uB2E8\uC774 \uC587\uC544\uC84C\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 15e3, repairMax: 25e3, costSource: WASH, supplies: ["\uCCAD\uBC14\uC9C0 \uC218\uC120 \uD328\uCE58", "\uB2E4\uB9AC\uBBF8 \uC811\uCC29 \uD328\uCE58"] },
    { id: "jeans-hem", itemId: "jeans", name: "\uBC11\uB2E8 \uD574\uC9D0\xB7\uAE30\uC7A5 \uC218\uC120", symptoms: ["\uBC11\uB2E8 \uB72F\uC5B4\uC9D0", "\uAE38\uC774"], check: "\uBC11\uB2E8 \uC2E4\uBC25\uC774 \uD480\uB838\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 6e3, repairMax: 1e4, costSource: WASH, supplies: ["\uBC14\uB290\uC9C8 \uC138\uD2B8", "\uCCAD\uBC14\uC9C0 \uC2E4"] },
    { id: "jeans-button", itemId: "jeans", name: "\uB2E8\uCD94\xB7\uB9AC\uBCB3 \uBE60\uC9D0", symptoms: ["\uB2E8\uCD94 \uB5A8\uC5B4\uC9D0"], check: "\uB5A8\uC5B4\uC9C4 \uB2E8\uCD94\uAC00 \uC788\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 3e3, repairMax: 7e3, supplies: ["\uCCAD\uBC14\uC9C0 \uB2E8\uCD94 \uAD50\uCCB4 \uD0A4\uD2B8", "\uB9DD\uCE58"] },
    // 셔츠·니트
    { id: "shirt-button", itemId: "shirt", name: "\uB2E8\uCD94 \uB5A8\uC5B4\uC9D0", symptoms: ["\uB2E8\uCD94 \uC5C6\uC74C"], check: "\uC5EC\uBD84 \uB2E8\uCD94\uAC00 \uC548\uCABD \uB77C\uBCA8\uC5D0 \uB2EC\uB824 \uC788\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 1e3, repairMax: 5e3, costSource: WASH, supplies: ["\uBC14\uB290\uC9C8 \uC138\uD2B8", "\uC154\uCE20 \uB2E8\uCD94"] },
    { id: "shirt-seam", itemId: "shirt", name: "\uC194\uAE30(\uBC15\uC74C\uC9C8) \uB72F\uC5B4\uC9D0", symptoms: ["\uC606\uC120 \uD130\uC9D0", "\uACA8\uB4DC\uB791\uC774 \uAD6C\uBA4D"], check: "\uC6D0\uB2E8\uC740 \uBA40\uCA61\uD558\uACE0 \uC2E4\uB9CC \uD480\uB838\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 3e3, repairMax: 8e3, costSource: WASH, supplies: ["\uBC14\uB290\uC9C8 \uC138\uD2B8"] },
    { id: "shirt-hole", itemId: "shirt", name: "\uCC9C\uC5D0 \uB09C \uAD6C\uBA4D\xB7\uCC22\uC5B4\uC9D0", symptoms: ["\uAD6C\uBA4D", "\uCC22\uC5B4\uC9D0", "\uD574\uC9D0"], check: "\uAD6C\uBA4D\uC774 2cm\uBCF4\uB2E4 \uC791\uC740\uC9C0, \uC8FC\uBCC0 \uCC9C\uC774 \uC587\uC544\uC84C\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 5e3, repairMax: 25e3, costSource: "\uC720\uB2C8\uD074\uB85C\xB7\uC138\uD0C1\uD2B9\uACF5\uB300 \uC218\uC120 \uAC00\uACA9\uD45C \uAE30\uC900", supplies: ["\uC637 \uC218\uC120 \uD328\uCE58", "\uBC14\uB290\uC9C8 \uC138\uD2B8"] },
    { id: "shirt-pilling", itemId: "shirt", name: "\uBCF4\uD480", symptoms: ["\uBCF4\uD480", "\uD138\uBB49\uCE68"], check: "\uBCF4\uD480 \uC81C\uAC70\uAE30\uB85C \uD55C \uBD80\uBD84\uB9CC \uC2DC\uD5D8\uD574 \uBCF4\uAE30", diy: "easy", repairMin: 0, repairMax: 1e4, supplies: ["\uBCF4\uD480 \uC81C\uAC70\uAE30"] },
    // 운동화
    { id: "sneakers-sole", itemId: "sneakers", name: "\uBC11\uCC3D \uB5A8\uC5B4\uC9D0", symptoms: ["\uBC11\uCC3D \uBC8C\uC5B4\uC9D0", "\uC785 \uBC8C\uB9BC"], check: "\uBC11\uCC3D\uC774 \uC55E\uCF54\uB9CC \uB5A8\uC5B4\uC84C\uB294\uC9C0 \uC804\uCCB4\uC778\uC9C0 \uD655\uC778", diy: "normal", repairMin: 15e3, repairMax: 29e3, costSource: SHOES, supplies: ["\uC2E0\uBC1C \uC804\uC6A9 \uC811\uCC29\uC81C", "\uC9D1\uAC8C"] },
    { id: "sneakers-heel", itemId: "sneakers", name: "\uB4A4\uAFC8\uCE58 \uC548\uAC10 \uD574\uC9D0", symptoms: ["\uB4A4\uAFC8\uCE58 \uAD6C\uBA4D", "\uC548\uAC10 \uCC22\uC5B4\uC9D0"], check: "\uC548\uCABD \uB4A4\uAFC8\uCE58 \uCC9C\uC774 \uCC22\uC5B4\uC84C\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 25e3, repairMax: 39e3, costSource: SHOES },
    { id: "sneakers-wear", itemId: "sneakers", name: "\uBC11\uCC3D \uB9C8\uBAA8", symptoms: ["\uBC11\uCC3D \uB2F3\uC74C", "\uBBF8\uB044\uB7EC\uC6C0"], check: "\uBC11\uCC3D \uBB34\uB2AC\uAC00 \uAC70\uC758 \uC5C6\uC5B4\uC84C\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 6e4, costSource: SHOES },
    // 구두
    { id: "shoes-heel", itemId: "dress_shoes", name: "\uAD7D(\uB4A4\uCD95) \uB2F3\uC74C", symptoms: ["\uAD7D \uB2F3\uC74C", "\uB4A4\uCD95 \uB2F3\uC74C", "\uB531\uB531 \uC18C\uB9AC"], check: "\uB4A4\uCD95 \uACE0\uBB34\uAC00 \uBE44\uC2A4\uB4EC\uD788 \uB2F3\uC558\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 1e4, repairMax: 2e4, costSource: SHOES },
    { id: "shoes-sole", itemId: "dress_shoes", name: "\uBC11\uCC3D \uB5A8\uC5B4\uC9D0\xB7\uAD6C\uBA4D", symptoms: ["\uBC11\uCC3D \uBC8C\uC5B4\uC9D0", "\uBC11\uCC3D \uAD6C\uBA4D", "\uBB3C \uC0D8"], check: "\uBC11\uCC3D\uC774 \uB5A8\uC5B4\uC9C4 \uAC74\uC9C0, \uAD6C\uBA4D\uC774 \uB09C \uAC74\uC9C0 \uD655\uC778", diy: "pro", repairMin: 25e3, repairMax: 8e4, costSource: SHOES },
    { id: "shoes-scuff", itemId: "dress_shoes", name: "\uAC00\uC8FD \uAE01\uD798\xB7\uC0C9 \uBE60\uC9D0", symptoms: ["\uAE01\uD798", "\uC0C9 \uBC14\uB7A8", "\uAC00\uC8FD \uAC08\uB77C\uC9D0"], check: "\uAE01\uD78C \uACF3\uC774 \uAC89\uB9CC \uC0C1\uD588\uB294\uC9C0, \uAC00\uC8FD\uC774 \uAC08\uB77C\uC84C\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 2e4, costSource: SHOES, more: { label: "\uB9E1\uACA8\uC11C \uC5FC\uC0C9\uD558\uBA74", min: 2e4, max: 4e4 }, supplies: ["\uAD6C\uB450\uC57D", "\uAC00\uC8FD \uD06C\uB9BC"] },
    // 가방
    { id: "bag-strap", itemId: "bag", name: "\uB048\xB7\uC190\uC7A1\uC774 \uB04A\uC5B4\uC9D0", symptoms: ["\uB048 \uB04A\uC5B4\uC9D0", "\uC190\uC7A1\uC774 \uB72F\uC5B4\uC9D0"], check: "\uB048 \uC790\uCCB4\uAC00 \uB04A\uACBC\uB294\uC9C0, \uBC15\uC74C\uC9C8\uB9CC \uD480\uB838\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 2e4, repairMax: 6e4, costSource: "\uAE08\uAC15\uC81C\uD654\xB7\uC324\uC18C\uB098\uC774\uD2B8 \uACF5\uC2DD \uC218\uC120\uBE44 \uB4F1 \uC218\uC120 \uAC00\uACA9\uD45C \uAE30\uC900", supplies: ["\uAC00\uC8FD \uC218\uC120 \uBC14\uB298 \uC2E4 \uC138\uD2B8", "\uAC00\uBC29 \uB048 \uAD50\uCCB4\uC6A9"] },
    { id: "bag-zipper", itemId: "bag", name: "\uC9C0\uD37C \uACE0\uC7A5", symptoms: ["\uC9C0\uD37C \uC548 \uB2EB\uD798", "\uC9C0\uD37C \uBC8C\uC5B4\uC9D0"], check: "\uC2AC\uB77C\uC774\uB354\uB9CC \uD5D0\uAC70\uC6B4\uC9C0, \uC774\uBE68\uC774 \uBE60\uC84C\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 15e3, repairMax: 4e4, costSource: "\uAE08\uAC15\uC81C\uD654\xB7\uC324\uC18C\uB098\uC774\uD2B8 \uACF5\uC2DD \uC218\uC120\uBE44 \uB4F1 \uC218\uC120 \uAC00\uACA9\uD45C \uAE30\uC900", supplies: ["\uC9C0\uD37C \uC2AC\uB77C\uC774\uB354 \uAD50\uCCB4 \uD0A4\uD2B8", "\uB871\uB178\uC988 \uD39C\uCE58"] }
  ];
  var REF_SOURCE = "\uC218\uB9AC \uC5C5\uCCB4\uC640 \uD6C4\uAE30\uC5D0\uC11C \uBAA8\uC740 \uCC38\uACE0 \uBC94\uC704 (2026-12-29, \uACF5\uC2DD \uAC00\uACA9 \uC544\uB2D8)";
  var VISIT_FEE = "\uCD9C\uC7A5\uBE44\uAC00 \uB530\uB85C \uBD99\uC744 \uC218 \uC788\uC5B4\uC694. \uC0BC\uC131\xB7LG \uACF5\uC2DD \uCD9C\uC7A5\uBE44\uB294 2.8\uB9CC\uC6D0\uBD80\uD130\uC774\uACE0, \uC800\uB141\xB7\uD734\uC77C\uACFC \uC5EC\uB984\uC5D0\uB294 \uB354 \uBE44\uC2F8\uC694.";
  var UNPRICED_ITEMS = [
    { id: "washer", category: "appliance", name: "\uC138\uD0C1\uAE30" },
    { id: "fridge", category: "appliance", name: "\uB0C9\uC7A5\uACE0" }
  ];
  var HEAVY = "\uBB34\uAC70\uC6CC\uC11C \uD63C\uC790 \uC62E\uAE30\uBA74 \uB2E4\uCE60 \uC218 \uC788\uC5B4\uC694. \uC62E\uAE30\uC9C0 \uB9D0\uACE0 \uAE30\uC0AC\uB97C \uBD80\uB974\uC138\uC694.";
  var UNPRICED_FAULTS = [
    // 세탁기
    { id: "washer-drain", itemId: "washer", name: "\uBC30\uC218 \uD544\uD130\xB7\uD638\uC2A4 \uB9C9\uD798", symptoms: ["\uBB3C \uC548 \uBE60\uC9D0", "\uD0C8\uC218 \uC548 \uB428"], check: "\uC804\uC6D0\uC744 \uB044\uACE0, \uBC30\uC218 \uD638\uC2A4\uAC00 \uAEBE\uC600\uB294\uC9C0, \uBC30\uC218 \uD544\uD130\uC5D0 \uCC0C\uAEBC\uAE30\uAC00 \uB07C\uC5C8\uB294\uC9C0 \uD655\uC778", refCost: { min: 4e4, max: 15e4 }, diy: "easy", part: { name: "\uBC30\uC218\uD38C\uD504 \uAC70\uB984\uB9DD", price: 5400, member: 5100, from: true, url: lgPart("383EER2001A"), use: SWAP } },
    { id: "washer-inlet", itemId: "washer", name: "\uBB3C \uB4E4\uC5B4\uC624\uB294 \uAE38 \uB9C9\uD798", symptoms: ["\uBB3C \uC548 \uB098\uC634", "\uBB3C \uC548 \uBC1B\uC544\uC9D0"], check: "\uC218\uB3C4\uAF2D\uC9C0\uAC00 \uC5F4\uB824 \uC788\uB294\uC9C0, \uBB3C \uB4E4\uC5B4\uC624\uB294 \uD638\uC2A4\uAC00 \uAEBE\uC774\uAC70\uB098 \uC5BC\uC5C8\uB294\uC9C0 \uD655\uC778", refCost: { min: 4e4, max: 15e4 }, diy: "easy", part: { name: "\uAE09\uC218\uD638\uC2A4 (\uB0C9\uC218, \uC628\uC218)", price: 30800, member: 29200, url: lgPart("aem73533102"), use: SWAP } },
    { id: "washer-balance", itemId: "washer", name: "\uBE68\uB798 \uC3E0\uB9BC\xB7\uC218\uD3C9 \uC548 \uB9DE\uC74C", symptoms: ["\uC2EC\uD558\uAC8C \uD754\uB4E4\uB9BC", "\uD0C8\uC218\uD560 \uB54C \uCFF5\uCFF5 \uC18C\uB9AC"], check: "\uBE68\uB798\uB97C \uACE0\uB974\uAC8C \uD3B4\uACE0, \uC138\uD0C1\uAE30\uAC00 \uAE30\uC6B8\uAC70\uB098 \uD754\uB4E4\uB9AC\uC9C0 \uC54A\uB294\uC9C0 \uD655\uC778", diy: "easy", part: { name: "\uC218\uD3C9 \uC870\uC815 \uB2E4\uB9AC", price: 2800, member: 2600, url: lgPart("afc72755404"), use: SWAP } },
    { id: "washer-dirty", itemId: "washer", name: "\uC138\uD0C1\uC870 \uB54C\xB7\uACF0\uD321\uC774", symptoms: ["\uB0C4\uC0C8", "\uBE68\uB798\uC5D0 \uCC0C\uAEBC\uAE30"], check: "\uC138\uD0C1\uC870 \uCCAD\uC18C \uC138\uC81C\uB85C \uD1B5\uC138\uCC99\uC744 \uD55C \uBC88 \uB3CC\uB824 \uBCF4\uAE30", refCost: { min: 69e3, max: 11e4 }, diy: "easy", part: { name: "\uC138\uD0C1\uAE30 \uAD00\uB9AC\uC81C (500ml)", price: 21500, member: 20400, url: lgPart("aaa31352214"), use: { when: "\uC9C1\uC811 \uCCAD\uC18C\uD558\uBA74", at: "\uC9C1\uC811 \uCCAD\uC18C\uD560 \uB54C" } } },
    { id: "washer-leak", itemId: "washer", name: "\uD638\uC2A4\xB7\uBB38 \uD328\uD0B9\uC5D0\uC11C \uBB3C \uC0D8", symptoms: ["\uBB3C \uC0D8", "\uBC14\uB2E5 \uC816\uC74C"], check: "\uC218\uB3C4\uAF2D\uC9C0\uB97C \uC7A0\uADF8\uACE0, \uC5B4\uB514\uAC00 \uC816\uC5C8\uB294\uC9C0 \uB208\uC73C\uB85C\uB9CC \uD655\uC778", refCost: { min: 4e4, max: 15e4 }, diy: "pro", safety: "\uC816\uC740 \uBC14\uB2E5\uC5D0\uC11C \uCF54\uB4DC\uB97C \uB9CC\uC9C0\uBA74 \uAC10\uC804\uB420 \uC218 \uC788\uC5B4\uC694. \uBB3C\uAE30\uB97C \uD53C\uD558\uACE0 \uC4F0\uC9C0 \uB9C8\uC138\uC694." },
    { id: "washer-door", itemId: "washer", name: "\uBB38 \uC7A0\uAE08\uC7A5\uCE58 \uACE0\uC7A5", symptoms: ["\uBB38 \uC548 \uC5F4\uB9BC", "\uBB38 \uC548 \uC7A0\uAE40"], check: "\uBB38 \uD2C8\uC5D0 \uC637\uC774 \uB07C\uC5C8\uB294\uC9C0, \uD1B5\uC5D0 \uBB3C\uC774 \uB0A8\uC544 \uC788\uB294\uC9C0 \uD655\uC778", refCost: { min: 4e4, max: 15e4 }, diy: "pro", safety: "\uC5B5\uC9C0\uB85C \uC5F4\uBA74 \uB2E4\uCE58\uAC70\uB098 \uBB3C\uC774 \uC3DF\uC544\uC9C8 \uC218 \uC788\uC5B4\uC694." },
    { id: "washer-motor", itemId: "washer", name: "\uBAA8\uD130\xB7\uBCA8\uD2B8 \uACE0\uC7A5", symptoms: ["\uD1B5 \uC548 \uB3CC\uC544\uAC10", "\uC719 \uC18C\uB9AC\uB9CC \uB0A8"], check: "\uBE68\uB798\uB97C \uC904\uC5EC\uB3C4 \uD1B5\uC774 \uC548 \uB3CC\uC544\uAC00\uB294\uC9C0 \uD655\uC778", refCost: { min: 15e4, max: 4e5 }, diy: "pro", safety: ELEC },
    { id: "washer-power", itemId: "washer", name: "\uC804\uC6D0\xB7\uC870\uC791\uBD80 \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uBC84\uD2BC \uC548 \uB20C\uB9BC"], check: "\uB2E4\uB978 \uCF58\uC13C\uD2B8\uC5D0 \uAF42\uC544\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", refCost: { min: 15e4, max: 4e5 }, diy: "pro", safety: ELEC },
    // 냉장고
    { id: "fridge-cooling", itemId: "fridge", name: "\uCC28\uAC11\uAC8C \uD558\uB294 \uC7A5\uCE58(\uCEF4\uD504\uB808\uC11C\xB7\uB0C9\uB9E4) \uACE0\uC7A5", symptoms: ["\uC548 \uC2DC\uC6D0\uD568", "\uC74C\uC2DD \uB179\uC74C"], check: "\uC628\uB3C4 \uC124\uC815\uC774 \uB9DE\uB294\uC9C0, \uB4A4\uCABD\uACFC \uC606\uCABD\uC774 \uBCBD\uC5D0 \uB108\uBB34 \uBD99\uC9C0 \uC54A\uC558\uB294\uC9C0 \uD655\uC778", refCost: { min: 15e4, max: 55e4 }, diy: "pro", safety: HEAVY },
    { id: "fridge-fan", itemId: "fridge", name: "\uCC2C \uBC14\uB78C \uB3C4\uB294 \uAE38 \uB9C9\uD798\xB7\uD32C \uACE0\uC7A5", symptoms: ["\uB0C9\uB3D9\uC740 \uB418\uB294\uB370 \uB0C9\uC7A5 \uC548 \uB428"], check: "\uC548\uCABD \uCC2C \uBC14\uB78C \uB098\uC624\uB294 \uAD6C\uBA4D\uC744 \uC74C\uC2DD\uC774 \uB9C9\uACE0 \uC788\uB294\uC9C0 \uD655\uC778", refCost: { min: 15e4, max: 29e4 }, diy: "pro", safety: ELEC },
    { id: "fridge-gasket", itemId: "fridge", name: "\uBB38 \uACE0\uBB34\uD328\uD0B9 \uB0A1\uC74C", symptoms: ["\uBB38 \uC798 \uC548 \uB2EB\uD798", "\uC131\uC5D0 \uB9CE\uC774 \uB08C"], check: "\uBB38 \uACE0\uBB34\uD328\uD0B9\uC774 \uB354\uB7FD\uAC70\uB098 \uCC22\uC5B4\uC84C\uB294\uC9C0, \uBB38\uC5D0 \uC885\uC774\uB97C \uB07C\uC6E0\uC744 \uB54C \uC27D\uAC8C \uBE60\uC9C0\uB294\uC9C0 \uD655\uC778", refCost: { min: 3e4, max: 15e4 }, diy: "normal" },
    { id: "fridge-drain", itemId: "fridge", name: "\uBB3C \uBE60\uC9C0\uB294 \uAD6C\uBA4D \uB9C9\uD798", symptoms: ["\uC548\uC5D0 \uBB3C \uACE0\uC784", "\uBC14\uB2E5\uC5D0 \uBB3C \uC0D8"], check: "\uC548\uCABD \uB9E8 \uC544\uB798\uC5D0 \uBB3C\uC774\uB098 \uC5BC\uC74C\uC774 \uACE0\uC600\uB294\uC9C0 \uD655\uC778", refCost: { min: 3e4, max: 1e5 }, diy: "pro", safety: "\uC816\uC740 \uBC14\uB2E5\uC5D0\uC11C \uCF54\uB4DC\uB97C \uB9CC\uC9C0\uBA74 \uAC10\uC804\uB420 \uC218 \uC788\uC5B4\uC694. \uBC14\uB2E5 \uBB3C\uBD80\uD130 \uB2E6\uC544 \uC8FC\uC138\uC694." },
    { id: "fridge-noise", itemId: "fridge", name: "\uC218\uD3C9 \uC548 \uB9DE\uC74C\xB7\uBCBD\uC5D0 \uB2FF\uC544 \uB5A8\uB9BC", symptoms: ["\uC18C\uC74C", "\uB35C\uB35C\uAC70\uB9BC"], check: "\uB0C9\uC7A5\uACE0\uAC00 \uBCBD\uC774\uB098 \uC606 \uBB3C\uAC74\uC5D0 \uB2FF\uC558\uB294\uC9C0, \uBC14\uB2E5\uC5D0\uC11C \uD754\uB4E4\uB9AC\uB294\uC9C0 \uD655\uC778", diy: "easy" },
    { id: "fridge-power", itemId: "fridge", name: "\uC804\uC6D0\xB7\uC804\uC120 \uCABD \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uC548\uCABD \uBD88 \uC548 \uB4E4\uC5B4\uC634"], check: "\uB2E4\uB978 \uCF58\uC13C\uD2B8\uC5D0 \uAF42\uC544\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", refCost: { min: 5e4, max: 35e4 }, diy: "pro", safety: ELEC }
  ];
  var OTHER_ITEM = { id: "other_appliance", category: "appliance", name: "\uADF8 \uC678 \uAC00\uC804" };
  var OTHER_FAULTS = [
    { id: "other-burning", itemId: "other_appliance", name: "\uACFC\uC5F4\xB7\uD569\uC120 \uC704\uD5D8", symptoms: ["\uD0C4 \uB0C4\uC0C8", "\uC5F0\uAE30", "\uBD88\uAF43\xB7\uC2A4\uD30C\uD06C", "\uC2A4\uD30C\uD06C"], check: "\uBC14\uB85C \uC804\uC6D0 \uCF54\uB4DC\uB97C \uBF51\uACE0 \uB2E4\uC2DC \uCF1C\uC9C0 \uB9C8\uC138\uC694", diy: "pro", safety: "\uBD88\uC774 \uB0A0 \uC218 \uC788\uC5B4\uC694. \uBC14\uB85C \uCF54\uB4DC\uB97C \uBF51\uACE0, \uACE0\uCE60 \uB54C\uAE4C\uC9C0 \uC4F0\uC9C0 \uB9C8\uC138\uC694." },
    { id: "other-leak", itemId: "other_appliance", name: "\uBB3C\uC774 \uC0C8\uB294 \uBD80\uBD84 \uACE0\uC7A5", symptoms: ["\uBB3C\xA0\uC0D8", "\uBB3C\uC774\xA0\uC0C8 \uB098\uC634", "\uB204\uC218"], check: "\uC804\uC6D0 \uCF54\uB4DC\uB97C \uBF51\uACE0, \uC5B4\uB514\uAC00 \uC816\uC5C8\uB294\uC9C0 \uB208\uC73C\uB85C\uB9CC \uD655\uC778", diy: "pro", safety: "\uC816\uC740 \uC804\uAE30 \uC81C\uD488\uC740 \uAC10\uC804\uB420 \uC218 \uC788\uC5B4\uC694. \uCF54\uB4DC\uB97C \uBF51\uACE0 \uC4F0\uC9C0 \uB9C8\uC138\uC694." },
    { id: "other-power", itemId: "other_appliance", name: "\uC804\uC6D0\xB7\uC804\uC120 \uCABD \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uC791\uB3D9 \uC548 \uD568", "\uBC84\uD2BC \uC548 \uB20C\uB9BC"], check: "\uB2E4\uB978 \uCF58\uC13C\uD2B8\uC5D0 \uAF42\uC544\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", diy: "pro", safety: ELEC },
    { id: "other-heat", itemId: "other_appliance", name: "\uB370\uC6B0\uB294 \uBD80\uD488(\uC5F4\uC120) \uACE0\uC7A5", symptoms: ["\uC548\xA0\uB370\uC6CC \uC90C", "\uC548\xA0\uB728\uAC70\uC6C0", "\uC628\uB3C4\xA0\uC774\uC0C1"], check: "\uC628\uB3C4 \uC124\uC815\uC774 \uB0AE\uAC8C \uB418\uC5B4 \uC788\uC9C0 \uC54A\uC740\uC9C0 \uD655\uC778", diy: "pro", safety: ELEC },
    { id: "other-battery", itemId: "other_appliance", name: "\uBC30\uD130\uB9AC \uC218\uBA85 \uC800\uD558\xB7\uCDA9\uC804 \uBD88\uB7C9", symptoms: ["\uAE08\uBC29 \uAEBC\uC9D0", "\uC0AC\uC6A9\xA0\uC2DC\uAC04 \uC9E7\uC74C", "\uCDA9\uC804 \uC548 \uB428"], check: "\uCDA9\uC804\uC120\uC744 \uBC14\uAFD4 \uC644\uC804\uD788 \uCDA9\uC804\uD55C \uB4A4\uC5D0\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", diy: "pro", safety: "\uBC30\uD130\uB9AC\uAC00 \uBD80\uD480\uC5C8\uC73C\uBA74 \uBC14\uB85C \uC4F0\uC9C0 \uB9C8\uC138\uC694. \uB204\uB974\uAC70\uB098 \uB72F\uC9C0 \uB9C8\uC138\uC694." },
    { id: "other-speaker", itemId: "other_appliance", name: "\uC18C\uB9AC \uB098\uB294 \uBD80\uD488(\uC2A4\uD53C\uCEE4) \uACE0\uC7A5", symptoms: ["\uC18C\uB9AC\uAC00\xA0\uC548 \uB098\uC634"], check: "\uC18C\uB9AC \uD06C\uAE30\uAC00 0\uC774\uAC70\uB098 \uC74C\uC18C\uAC70\uB85C \uB418\uC5B4 \uC788\uC9C0 \uC54A\uC740\uC9C0 \uD655\uC778", diy: "pro", safety: ELEC },
    { id: "other-motor", itemId: "other_appliance", name: "\uBAA8\uD130\xB7\uC6C0\uC9C1\uC774\uB294 \uBD80\uD488 \uACE0\uC7A5", symptoms: ["\uC774\uC0C1\uD55C\xA0\uC18C\uB9AC", "\uC18C\uC74C", "\uB35C\uB35C\uAC70\uB9BC", "\uC548 \uB3CC\uC544\uAC10"], check: "\uD3C9\uD3C9\uD55C \uACF3\uC5D0 \uB193\uC600\uB294\uC9C0, \uD5D0\uAC70\uC6B4 \uBD80\uD488\uC774 \uC788\uB294\uC9C0 \uB208\uC73C\uB85C\uB9CC \uD655\uC778", diy: "pro", safety: ELEC },
    { id: "other-clog", itemId: "other_appliance", name: "\uBA3C\uC9C0\xB7\uD544\uD130 \uB9C9\uD798", symptoms: ["\uBC14\uB78C \uC57D\uD568", "\uD761\uC785 \uC57D\uD568", "\uD544\uD130 \uB9C9\uD798"], check: "\uC804\uC6D0\uC744 \uB044\uACE0 \uCF54\uB4DC\uB97C \uBF51\uC740 \uB4A4, \uBE84 \uC218 \uC788\uB294 \uD544\uD130\uC758 \uBA3C\uC9C0\uB97C \uD138\uC5B4 \uBCF4\uAE30", diy: "easy" }
  ];
  var itemById = (id) => ITEMS.find((i) => i.id === id);
  var faultById = (id) => FAULTS.find((f) => f.id === id);
  var faultsForItem = (itemId) => FAULTS.filter((f) => f.itemId === itemId);
  function repairCost(f, brand, hit2) {
    const base = { min: f.repairMin, max: f.repairMax, source: f.costSource, more: f.more };
    const m = hit2?.model?.costs[f.id];
    const group = groupById(hit2?.group) ?? defaultGroup(f.itemId, brand);
    const c = m ?? (group && groupCost(group.id, f.id));
    if (!c || !group) return base;
    const name = m ? hit2.model.name : group.name;
    const near = hit2 ? [] : GROUPS.filter((g) => g.itemId === f.itemId && (brand !== "apple" && brand !== "samsung" || g.brand === brand));
    const groups = hit2 ? void 0 : near.flatMap((g) => {
      const x = groupCost(g.id, f.id);
      return x ? [{ name: f.id === "phone-screen" && /fold|flip/.test(g.id) ? `${g.name} \uC548\uCABD \uD654\uBA74` : g.name, min: x.min, max: x.max }] : [];
    });
    const extra = {
      source: [...new Set([group, ...near].map((g) => g.source))].join(", "),
      // 함께 보여 주는 묶음의 출처도 모두 적음
      note: m?.note,
      basis: name,
      groups
    };
    return f.more ? { ...base, ...extra, more: { label: f.more.label, min: c.min, max: c.max } } : { min: c.min, max: c.max, ...extra };
  }
  function priceTable(item, brand, hit2) {
    return groupById(hit2?.group) ?? (brand === "apple" || brand === "samsung" ? defaultGroup(item.id, brand) : void 0) ?? item;
  }
  var NO_PRICE_ITEMS = [...UNPRICED_ITEMS, OTHER_ITEM];
  var NO_PRICE_FAULTS = [...UNPRICED_FAULTS, ...OTHER_FAULTS];
  var hasNoPrice = (itemId) => NO_PRICE_ITEMS.some((i) => i.id === itemId);
  var anyItemById = (id) => NO_PRICE_ITEMS.find((i) => i.id === id) ?? itemById(id);
  var anyFaultById = (id) => faultById(id) ?? NO_PRICE_FAULTS.find((f) => f.id === id);
  var anyFaultsForItem = (itemId) => hasNoPrice(itemId) ? NO_PRICE_FAULTS.filter((f) => f.itemId === itemId) : faultsForItem(itemId);

  // app/src/lib/costs.ts
  function costRows(itemId, brand, hit2) {
    return anyFaultsForItem(itemId).flatMap((c) => {
      const f = faultById(c.id);
      if (f) return [{ faultId: f.id, name: f.name, ...repairCost(f, brand, hit2) }];
      return c.refCost ? [{ faultId: c.id, name: c.name, ...c.refCost }] : [];
    });
  }
  function withPaid(cost, fault, stats) {
    const s = stats.find((x) => x.item === fault.itemId && x.fault_id === fault.id);
    const at = cost.more ?? (fault.diy === "easy" ? null : cost);
    if (!s || !at || cost.basis || s.people < 5 || !(s.paid_min > 0) || !(s.paid_max >= s.paid_min)) return cost;
    const ratio = (s.paid_min + s.paid_max) / (at.min + at.max);
    if (!(ratio >= 1 / 3 && ratio <= 3)) return cost;
    const from = `\uACE0\uCE60\uC9C0\uB3C4 \uC0AC\uC6A9\uC790 ${s.people}\uBA85\uC774 \uC2E4\uC81C\uB85C \uB0B8 \uB3C8`, paid = { min: s.paid_min, max: s.paid_max };
    return cost.more ? { ...cost, more: { ...cost.more, ...paid }, source: `${cost.source ?? COST_SOURCE} \xB7 ${cost.more.label}: ${from}` } : { ...cost, ...paid, source: from };
  }
  var won = (n) => `${n.toLocaleString("ko-KR")}\uC6D0`;
  var FREE_SHIPPING = 2e4;
  function partText(fault, brand) {
    const p = fault.part;
    if (!p || brand !== "lg" && brand !== "other") return null;
    const head = brand === "lg" ? p.use.when : `LG \uB4DC\uB7FC \uC138\uD0C1\uAE30\uB77C\uBA74 ${p.use.at}`;
    return `${head} ${p.name} ${won(p.price)}${p.from ? "\uBD80\uD130" : ""} (\uD68C\uC6D0 ${won(p.member)}, ${p.member >= FREE_SHIPPING ? "\uBC30\uC1A1\uBE44 \uBB34\uB8CC" : "\uBC30\uC1A1\uBE44 \uB530\uB85C"}). LG\uC804\uC790 \uACF5\uC2DD\uBAB0 \uB4DC\uB7FC \uC138\uD0C1\uAE30\uC6A9\uC774\uC5D0\uC694. \uC0AC\uAE30 \uC804\uC5D0 \uC6B0\uB9AC \uC9D1 \uBAA8\uB378\uC5D0 \uB9DE\uB294\uC9C0 \uD655\uC778\uD558\uC138\uC694.`;
  }

  // app/src/lib/recommend.ts
  function recommend(p) {
    if (p.verdict === "replace") return null;
    const clothing = itemById(p.itemId)?.category === "clothing";
    const shop = !clothing ? p.route === "local_shop" ? "\uADFC\uCC98 \uC218\uB9AC\uC810" : "\uC11C\uBE44\uC2A4\uC13C\uD130(AS)" : /sneakers|shoes/.test(p.itemId) ? "\uAD6C\uB450 \uC218\uC120\uC9D1" : p.itemId === "bag" ? "\uAC00\uBC29 \uC218\uC120\uC9D1" : "\uC218\uC120\uC9D1";
    const lead = p.verdict === "consider" ? "\uACE0\uCE5C\uB2E4\uBA74 " : "";
    if (p.route === "diy" && p.fault.diy !== "pro" && !p.fault.safety && !p.danger)
      return { who: "self", title: `${lead}\uC9C1\uC811 \uACE0\uCE58\uB294 \uAC78 \uCD94\uCC9C\uD574\uC694`, reason: `\uC9D1\uC5D0\uC11C \uD574 \uBCFC \uC218 \uC788\uB294 \uACE0\uC7A5\uC774\uC5D0\uC694. \uD574 \uBCF4\uACE0 \uC548 \uB418\uBA74 ${clothing ? shop : "\uC11C\uBE44\uC2A4\uC13C\uD130(AS)"}\uC5D0 \uB9E1\uAE30\uC138\uC694.` };
    const reason = p.danger ? "\uC704\uD5D8\uD55C \uC99D\uC0C1\uC774\uC5D0\uC694. \uC9C1\uC811 \uC5F4\uAC70\uB098 \uACE0\uCE58\uC9C0 \uB9C8\uC138\uC694." : p.fault.safety ? "\uC9C1\uC811 \uACE0\uCE58\uBA74 \uB2E4\uCE60 \uC218 \uC788\uC5B4\uC694." : p.fault.diy === "pro" ? "\uC804\uBB38 \uB3C4\uAD6C\uC640 \uAE30\uC220\uC774 \uD544\uC694\uD55C \uACE0\uC7A5\uC774\uC5D0\uC694." : "\uB9E1\uAE30\uB294 \uD3B8\uC774 \uB354 \uC548\uC804\uD558\uACE0 \uAE54\uB054\uD574\uC694.";
    return { who: "pro", title: `${lead}${shop}\uC5D0 \uB9E1\uAE30\uB294 \uAC78 \uCD94\uCC9C\uD574\uC694`, reason };
  }

  // app/src/lib/verdict.ts
  var RULE_VERSION = "v1";
  var VERDICT_TEXT = {
    diy: { title: "\uC9C1\uC811 \uACE0\uCCD0 \uBCF4\uC138\uC694", sub: "\uAC04\uB2E8\uD55C \uC190\uC9C8\uB85C \uD574\uACB0\uB420 \uAC00\uB2A5\uC131\uC774 \uB192\uC544\uC694." },
    repair: { title: "\uACE0\uCE58\uB294 \uAC8C \uC774\uB4DD\uC774\uC5D0\uC694", sub: "\uC218\uB9AC\uBE44\uAC00 \uC0C8 \uC81C\uD488 \uAC00\uACA9\uBCF4\uB2E4 \uD6E8\uC52C \uC801\uC5B4\uC694." },
    replace: { title: "\uBC14\uAFB8\uB294 \uAC78 \uCD94\uCC9C\uD574\uC694", sub: "\uC0C8 \uC81C\uD488 \uAC12\uC5D0 \uBE44\uD574 \uC218\uB9AC\uBE44 \uBD80\uB2F4\uC774 \uCEE4\uC694." },
    consider: { title: "\uACE0\uBBFC\uD574 \uBCFC \uB9CC\uD574\uC694", sub: "\uC218\uB9AC\uC640 \uAD50\uCCB4 \uBE44\uC6A9\uC774 \uBE44\uC2B7\uD574\uC694. \uC544\uB798 \uBE44\uAD50\uB97C \uD655\uC778\uD558\uC138\uC694." }
  };
  function decide(v) {
    const newMid = (v.newPriceMin + v.newPriceMax) / 2;
    if (v.diy === "easy" && v.repairMax <= newMid * 0.2) return "diy";
    if (v.repairMax >= newMid * 0.6) return "replace";
    if (v.age === "gt5" && v.repairMax >= newMid * 0.3) return "replace";
    if (v.repairMax <= newMid * 0.4) return "repair";
    return "consider";
  }
  function routeForVerdict(v, route, fault, category) {
    if (v === "diy") return "diy";
    if (v !== "replace" && fault.diy === "easy" && !fault.safety) return "diy";
    if (route === "diy" && (fault.diy === "pro" || fault.safety)) return category === "clothing" ? "local_shop" : "service_center";
    if (route === "service_center" && category === "clothing") return "local_shop";
    return route;
  }

  // app/src/lib/media.ts
  var MAX_SIDE = 1024;
  function canvasFrom(w, h) {
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    return c;
  }
  var b64 = (dataUrl) => dataUrl.split(",")[1];
  async function preparePhoto(file) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = fail;
      i.src = url;
    });
    const c = canvasFrom(img.width, img.height);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return { images: [{ data: b64(c.toDataURL("image/jpeg", 0.85)), type: "image/jpeg", label: "\uC0AC\uC9C4" }], previewUrl: url, kind: "photo" };
  }
  var MAX_VIDEO_MB = 200;
  var LOAD_MS = 2e4;
  var SEEK_MS = 8e3;
  var AUDIO_MS = 15e3;
  var SLOW_VIDEO = "\uB3D9\uC601\uC0C1\uC744 \uC77D\uB294 \uB370 \uB108\uBB34 \uC624\uB798 \uAC78\uB824\uC11C \uBA48\uCDC4\uC5B4\uC694. 30\uCD08 \uC548\uC73C\uB85C \uC9E7\uAC8C \uB2E4\uC2DC \uCC0D\uAC70\uB098, \uC0AC\uC9C4\uC73C\uB85C \uC62C\uB824 \uC8FC\uC138\uC694.";
  function within(p, ms) {
    let t;
    return Promise.race([p, new Promise((_, no) => {
      t = setTimeout(() => no(new Error(SLOW_VIDEO)), ms);
    })]).finally(() => clearTimeout(t));
  }
  function seek(v, t) {
    return new Promise((ok) => {
      v.onseeked = () => ok();
      v.currentTime = t;
    });
  }
  async function prepareVideo(file) {
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`\uB3D9\uC601\uC0C1\uC774 \uB108\uBB34 \uCEE4\uC694(${MAX_VIDEO_MB}MB\uAE4C\uC9C0). 30\uCD08 \uC548\uC73C\uB85C \uC9E7\uAC8C \uB2E4\uC2DC \uCC0D\uC5B4 \uC8FC\uC138\uC694.`);
    const url = URL.createObjectURL(file);
    try {
      return await readVideo(file, url);
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
  }
  async function readVideo(file, url) {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await within(new Promise((ok, fail) => {
      v.onloadeddata = () => ok();
      v.onerror = () => fail(new Error("\uB3D9\uC601\uC0C1\uC744 \uC5F4 \uC218 \uC5C6\uC5B4\uC694."));
    }), LOAD_MS);
    const dur = Math.min(v.duration || 0, 30);
    const images = [];
    for (const [i, r] of [0.1, 0.35, 0.6, 0.85].entries()) {
      await within(seek(v, dur * r), SEEK_MS);
      const c = canvasFrom(v.videoWidth, v.videoHeight);
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      images.push({ data: b64(c.toDataURL("image/jpeg", 0.8)), type: "image/jpeg", label: `\uB3D9\uC601\uC0C1 \uC7A5\uBA74 ${i + 1} (${(dur * r).toFixed(1)}\uCD08)` });
    }
    let audioSummary;
    try {
      const a = await within(file.arrayBuffer().then(analyzeAudio), AUDIO_MS);
      if (a) {
        images.push({ data: a.spectrogram, type: "image/png", label: "\uC18C\uB9AC \uC2A4\uD399\uD2B8\uB85C\uADF8\uB7A8 (\uAC00\uB85C: \uC2DC\uAC04, \uC138\uB85C: \uC18C\uB9AC \uB192\uC774 0~8kHz, \uBC1D\uC744\uC218\uB85D \uD070 \uC18C\uB9AC)" });
        audioSummary = a.summary;
      }
    } catch {
      audioSummary = void 0;
    }
    return { images, audioSummary, previewUrl: url, kind: "video" };
  }
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]];
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < len / 2; k++) {
          const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
          const ar = re[i + k + len / 2], ai = im[i + k + len / 2];
          const xr = ar * wr - ai * wi, xi = ar * wi + ai * wr;
          re[i + k + len / 2] = re[i + k] - xr;
          im[i + k + len / 2] = im[i + k] - xi;
          re[i + k] += xr;
          im[i + k] += xi;
        }
      }
    }
  }
  async function analyzeAudio(buf) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    let audio;
    try {
      audio = await ctx.decodeAudioData(buf);
    } finally {
      ctx.close();
    }
    if (!audio || audio.length === 0) return null;
    const sr = audio.sampleRate;
    const len = Math.min(audio.length, sr * 30);
    const ch = audio.getChannelData(0).subarray(0, len);
    const N = 1024;
    const cols = 400;
    const hop = Math.max(N, Math.floor((len - N) / cols));
    const maxBin = Math.min(N / 2, Math.floor(8e3 / sr * N));
    const mags = [];
    const rmsList = [];
    const binSum = new Float32Array(maxBin);
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let start = 0; start + N <= len; start += hop) {
      let rms = 0;
      for (let i = 0; i < N; i++) {
        const s = ch[start + i];
        rms += s * s;
        re[i] = s * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
        im[i] = 0;
      }
      rmsList.push(Math.sqrt(rms / N));
      fft(re, im);
      const m = new Float32Array(maxBin);
      for (let b = 0; b < maxBin; b++) {
        m[b] = 20 * Math.log10(Math.hypot(re[b], im[b]) + 1e-9);
        binSum[b] += Math.hypot(re[b], im[b]);
      }
      mags.push(m);
    }
    if (!mags.length) return null;
    const H = 256;
    const c = document.createElement("canvas");
    c.width = mags.length;
    c.height = H;
    const g = c.getContext("2d");
    const img = g.createImageData(c.width, H);
    let lo = Infinity, hi = -Infinity;
    for (const m of mags) for (const v of m) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    lo = Math.max(lo, hi - 80);
    mags.forEach((m, x) => {
      for (let y = 0; y < H; y++) {
        const b = Math.floor((H - 1 - y) / H * maxBin);
        const t = Math.max(0, Math.min(1, (m[b] - lo) / (hi - lo)));
        const v = Math.round(t * 255);
        const p = (y * c.width + x) * 4;
        img.data[p] = v;
        img.data[p + 1] = v;
        img.data[p + 2] = v;
        img.data[p + 3] = 255;
      }
    });
    g.putImageData(img, 0, 0);
    const db = (r) => 20 * Math.log10(r + 1e-9);
    const avg = rmsList.reduce((a, b) => a + b, 0) / rmsList.length;
    const peak = Math.max(...rmsList);
    let domBin = 1;
    for (let b = 2; b < maxBin; b++) if (binSum[b] > binSum[domBin]) domBin = b;
    const domHz = Math.round(domBin * sr / N);
    const frameSec = hop / sr;
    const env = rmsList.map((r) => r - avg);
    const varSum = env.reduce((a, b) => a + b * b, 0) || 1;
    const corr = [];
    for (let lag = Math.max(1, Math.round(0.15 / frameSec)); lag <= Math.round(2 / frameSec) && lag < env.length / 2; lag++) {
      let s = 0;
      for (let i = 0; i + lag < env.length; i++) s += env[i] * env[i + lag];
      corr.push([lag, s / varSum]);
    }
    const best = corr.reduce((m, [, r]) => Math.max(m, r), 0);
    const bestLag = corr.find(([, r], i) => r >= best * 0.85 && r >= (corr[i - 1]?.[1] ?? -1) && r >= (corr[i + 1]?.[1] ?? -1))?.[0] ?? 0;
    const repeating = best > 0.4 ? `\uC57D ${(bestLag * frameSec).toFixed(2)}\uCD08 \uAC04\uACA9\uC73C\uB85C \uBC18\uBCF5\uB418\uB294 \uC18C\uB9AC\uAC00 \uC788\uC74C (\uADDC\uCE59\uC131 ${best.toFixed(2)})` : "\uB69C\uB837\uD558\uAC8C \uBC18\uBCF5\uB418\uB294 \uC18C\uB9AC\uB294 \uC5C6\uC74C";
    const silent = db(peak) < -50;
    const summary = silent ? "\uC18C\uB9AC\uAC00 \uAC70\uC758 \uB179\uC74C\uB418\uC9C0 \uC54A\uC558\uC74C" : `\uAE38\uC774 ${(len / sr).toFixed(1)}\uCD08, \uD3C9\uADE0 \uD06C\uAE30 ${db(avg).toFixed(0)} dBFS, \uAC00\uC7A5 \uD070 \uC21C\uAC04 ${db(peak).toFixed(0)} dBFS, \uAC00\uC7A5 \uB450\uB4DC\uB7EC\uC9C4 \uC18C\uB9AC \uB192\uC774 \uC57D ${domHz} Hz, ${repeating}`;
    return { spectrogram: b64(c.toDataURL("image/png")), summary };
  }

  // app/src/data/symptom-words.ts
  var NO_POWER = /전원(이|은|도)?(전혀|아예)?(안|못)|안켜|켜지지않|(안|못)눌|눌러도(켜지지|안켜|반응)|반응이?없|먹통|작동(을|이|도)?(안|하지않)|불.{0,2}안들어/;
  var NOT_HOT = /안(데워|뜨거|따뜻|따듯|더워)|(데워|뜨거워|따뜻해)지지않|(음식|국|밥|물)이?(아직|그대로)?(차가|차갑|미지근)|열이?안/;
  var HOLE = /구멍|찢|뜯겼|뜯어졌|해졌|해짐/;
  var SYMPTOM_WORDS = {
    "earbuds-one-side": [/(한|왼|오른)(쪽|짝)/],
    "earbuds-mesh": [/소리.{0,6}작|작게들|볼륨.{0,10}작/, /먹먹|답답/],
    "earbuds-case": [/충전/, /케이스.{0,10}(불|안|못)/],
    "kettle-switch": [NO_POWER, /스위치|버튼/],
    "kettle-scale": [/소음|시끄|소리.{0,8}(커|크|나)/, /늦게|오래걸|느리/, /하얀|석회|물때|가루/],
    "kettle-leak": [/(물|밑|바닥|아래).{0,8}(새|샘|샌|젖|떨어)|누수/],
    "microwave-magnetron": [NOT_HOT],
    "microwave-turntable": [/(접시|판|회전).{0,6}(안|못|멈)/, /덜컹|덜그럭|덜덜/],
    "microwave-door": [/문.{0,12}(안|못|헐거|고장)/, /작동(을|이|도)?안|시작.{0,6}안/, /전원.{0,4}안|안켜/],
    "hairdryer-cord": [/(전선|선|줄|코드).{0,8}(움직|구부|만지|흔들|꺾)/, /가끔.{0,4}꺼|켜졌다꺼졌다|됐다안됐다/, /금방꺼|전원.{0,4}안|안켜/],
    "hairdryer-filter": [/^(?!.*뜨거운바람).*바람.{0,6}(약|안나|시원치|줄)/, /(저절로|자동|뜨거워지).{0,8}꺼/, /뜨거운냄새/],
    "hairdryer-heater": [/찬바람|차가운바람/, /뜨거운바람.{0,4}안/, NOT_HOT],
    "vacuum-battery": [/금방.{0,4}(꺼|멈)|조금만.{0,8}(꺼|멈)/, /배터리/, /사용시간|분밖에|충전.{0,10}못써/],
    "vacuum-brush": [/(브러시|브러쉬|솔|롤러|헤드).{0,8}(안|못|멈)/, /머리카락/],
    "vacuum-filter": [/흡입|빨아|빨려|안빨/, /소음|시끄|소리.{0,8}(커|크|나)/, /필터/],
    "phone-screen": [/액정|화면.{0,6}(깨|금|박살|줄)|깨졌|깨짐/, /터치/],
    "phone-battery": [/배터리/, /금방.{0,4}(꺼|닳)/, /뜨거워|발열/, /충전.{0,6}(자주|번)/],
    "phone-port": [/충전.{0,4}(안|못)/, /(흔들|선|케이블|단자).{0,10}(충전|안|반응)/],
    "rice-gasket": [/(김|증기).{0,8}(새|샘|샌|나)/, /설익|덜익/, /패킹/],
    "rice-pot": [/눌어|눌러붙|들러붙|(바닥|솥).{0,4}(붙|탄)/, /코팅|벗겨|까졌/],
    "rice-heater": [NO_POWER, /에러|오류/, /(밥|취사).{0,6}안(돼|되|눌)/, NOT_HOT],
    "fan-motor": [/(날개|선풍기).{0,4}(안|못)(돌|움직)|^안돌|^(?!.*(고개|머리|좌우|회전)).*안돌아가/, /느리|천천히/, /탄|타는/, NO_POWER, /바람.{0,4}안/],
    "fan-swing": [/회전/, /(고개|머리|좌우|옆으로).{0,10}(안|못)/],
    "fan-blade": [/소음|시끄|소리.{0,8}(커|크|나)/, /덜덜|달달|덜컹|흔들|떨/, /날개.{0,6}(금|깨|부러)/],
    "airfryer-basket": [/코팅|벗겨|까졌/, /눌어|눌러붙|들러붙|달라붙/],
    "airfryer-heater": [NOT_HOT, /안익|덜익|설익|그대로생/],
    "airfryer-power": [NO_POWER, /타이머/, /금방꺼/],
    "heat-controller": [/전원|안켜|반응이?없/, /온도.{0,6}(안|못)|조절/, /불.{0,3}안들/],
    "heat-wire": [/(한쪽|반쪽|일부|군데|부분).{0,8}(차|따뜻|안|뜨거)/, NOT_HOT, /탄|타는/],
    "heat-cover": [/커버|겉|얼룩|찢/],
    "humid-scale": [/(분무|김|수증기).{0,6}(약|줄|적)/, /냄새|비린내|곰팡이|물때|하얀|가루/],
    "humid-transducer": [/(분무|김|수증기).{0,8}안(나|돼|되)|안뿜/],
    "humid-power": [NO_POWER, /깜[빡박]/, /금방꺼|켜자마자/],
    "padding-zipper-slider": [/(지퍼|자크).{0,8}(벌어|열려|헐|안닫|안잠|안올)/, /(지퍼|자크).{0,4}고장/],
    "padding-zipper-full": [/(지퍼|자크).{0,6}(이가?|이빨).{0,3}(빠|부러)/, /(지퍼|자크).{0,4}(끊|빠졌|떨어)/],
    "padding-tear": [HOLE, /털.{0,4}(빠|나|새)/],
    "jeans-knee": [/^(?!.*밑단).*(구멍|찢|해졌|해짐|터졌)/, /무릎|허벅지|엉덩이/],
    "jeans-hem": [/밑단|기장/, /길어|길이|줄이/],
    "jeans-button": [/단추|리벳/],
    "shirt-button": [/단추/],
    "shirt-seam": [/솔기|박음질|실밥|옆선/, /(옆선|옆구리|겨드랑이|어깨).{0,6}(터|뜯|구멍|찢)/],
    "shirt-hole": [HOLE],
    "shirt-pilling": [/보풀|털뭉/],
    "sneakers-sole": [/(밑창|바닥|앞코|앞쪽).{0,6}(떨어|벌어|덜렁|들려|분리)/, /입.{0,3}벌/],
    "sneakers-heel": [/뒤꿈치/, /안감|안쪽/],
    "sneakers-wear": [/(밑창|바닥).{0,6}(닳|마모|구멍)/, /미끄/],
    "shoes-heel": [/굽|뒤축/, /딱딱|또각/],
    "shoes-sole": [/(밑창|바닥).{0,6}(떨어|벌어|구멍|덜렁|닳)/, /물.{0,4}(새|샘|들어)/],
    "shoes-scuff": [/긁|갈라|벗겨/, /색.{0,4}(바|빠|변)/],
    "bag-strap": [/(끈|손잡이|스트랩).{0,6}(끊|뜯|떨어|빠|고장)/],
    "bag-zipper": [/지퍼|자크/],
    "washer-drain": [/물.{0,6}(안|못)빠|배수/, /탈수(가|를|도)?.{0,3}(안|못)/],
    "washer-inlet": [/물.{0,6}(안|못)(나|들어|받|차)|급수/],
    "washer-balance": [/흔들|쿵|덜컹|덜덜|떨/, /소음|시끄|소리.{0,8}(커|크)/],
    "washer-dirty": [/^(?!.*(탄|타는)).*냄새/, /곰팡이|찌꺼기|때가/],
    "washer-leak": [/(바닥|밑|아래|호스|문).{0,8}(물|새|샘|젖)|물.{0,4}(새|샘|샌)|누수/],
    "washer-door": [/(문|뚜껑).{0,8}(안|못)(열|닫|잠)/],
    "washer-motor": [/(통|세탁조|모터).{0,6}(안|못)(돌|움직)|^안돌|세탁기.{0,2}안돌/, /탄|타는/],
    "washer-power": [NO_POWER],
    "fridge-cooling": [/안시원|안차|시원하지|차갑지|미지근|안얼|온도.{0,6}높/, /녹아|녹았|상해|상했/, /탄|타는/],
    "fridge-fan": [/냉동.{0,4}(되|돼|괜찮|멀쩡).{0,6}냉장/, /냉동.{0,4}(되|돼|괜찮|멀쩡)/, /(찬)?바람.{0,6}(안|약)/],
    "fridge-gasket": [/문.{0,8}(안닫|못닫|열려|헐)|패킹/, /성에|얼음.{0,4}(껴|끼|낌)/],
    "fridge-drain": [/물.{0,6}(고|새|샘|샌|떨어|흘)|누수/],
    "fridge-noise": [/소음|시끄|소리/, /덜덜|덜컹|떨/],
    "fridge-power": [NO_POWER, /불.{0,3}안(켜|들)/],
    "other-burning": [/탄내|탄냄새|타는냄새|연기|불꽃|스파크/, /탄내|탄냄새|타는냄새|연기|불꽃|스파크/],
    // 두 번: 위험한 쪽을 먼저 보여 줘요
    "other-leak": [/물.{0,4}(새|샘|샌)|누수/],
    "other-power": [NO_POWER],
    "other-heat": [NOT_HOT, /온도.{0,4}이상/],
    "other-battery": [/금방.{0,3}꺼/, /배터리|사용시간|충전.{0,4}(안|못)/],
    "other-speaker": [/소리.{0,4}안나/],
    "other-motor": [/이상한소리|소음|시끄|덜덜|덜컹/, /안돌아/],
    "other-clog": [/바람.{0,4}약|흡입.{0,6}약|안빨/, /필터|먼지/]
  };
  var SYMPTOM_CHIPS = {
    earbuds: ["\uD55C\uCABD\uB9CC \uC548 \uB4E4\uB824\uC694", "\uC18C\uB9AC\uAC00 \uC791\uACE0 \uBA39\uBA39\uD574\uC694", "\uCDA9\uC804\uC774 \uC548 \uB3FC\uC694"],
    kettle: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uBB3C\uC774 \uB2A6\uAC8C \uB053\uC5B4\uC694", "\uB053\uC744 \uB54C \uC18C\uB9AC\uAC00 \uCEE4\uC694", "\uBC14\uB2E5\uC73C\uB85C \uBB3C\uC774 \uC0C8\uC694"],
    microwave: ["\uB3CC\uC544\uAC00\uB294\uB370 \uC548 \uB370\uC6CC\uC838\uC694", "\uC811\uC2DC\uAC00 \uC548 \uB3CC\uC544\uAC00\uC694", "\uB35C\uCEF9\uAC70\uB824\uC694", "\uBB38\uC744 \uB2EB\uC544\uB3C4 \uC2DC\uC791\uC774 \uC548 \uB3FC\uC694", "\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694"],
    hairdryer: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uC120\uC744 \uC6C0\uC9C1\uC774\uBA74 \uAEBC\uC838\uC694", "\uB728\uAC70\uC6CC\uC9C0\uBA74 \uC800\uC808\uB85C \uAEBC\uC838\uC694", "\uBC14\uB78C\uC774 \uC57D\uD574\uC694", "\uCC2C\uBC14\uB78C\uB9CC \uB098\uC640\uC694"],
    vacuum: ["\uAE08\uBC29 \uAEBC\uC838\uC694", "\uC798 \uC548 \uBE68\uB824\uC694", "\uBE0C\uB7EC\uC2DC\uAC00 \uC548 \uB3CC\uC544\uC694", "\uC18C\uB9AC\uAC00 \uCEE4\uC694"],
    smartphone: ["\uD654\uBA74\uC774 \uAE68\uC84C\uC5B4\uC694", "\uD130\uCE58\uAC00 \uC548 \uB3FC\uC694", "\uBC30\uD130\uB9AC\uAC00 \uBE68\uB9AC \uB2F3\uC544\uC694", "\uCDA9\uC804\uC774 \uC548 \uB3FC\uC694"],
    rice_cooker: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uC5D0\uB7EC \uBC88\uD638\uAC00 \uB5A0\uC694", "\uB69C\uAED1\uC5D0\uC11C \uAE40\uC774 \uC0C8\uC694", "\uBC25\uC774 \uC124\uC775\uC5B4\uC694", "\uBC25\uC774 \uB20C\uC5B4\uBD99\uC5B4\uC694"],
    fan: ["\uB0A0\uAC1C\uAC00 \uC548 \uB3CC\uC544\uAC00\uC694", "\uCC9C\uCC9C\uD788 \uB3CC\uC544\uC694", "\uC88C\uC6B0 \uD68C\uC804\uC774 \uC548 \uB3FC\uC694", "\uB35C\uB35C\uAC70\uB9AC\uB294 \uC18C\uB9AC\uAC00 \uB098\uC694"],
    airfryer: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uC74C\uC2DD\uC774 \uC548 \uC775\uC5B4\uC694", "\uBC14\uC2A4\uCF13 \uCF54\uD305\uC774 \uBC97\uACA8\uC84C\uC5B4\uC694"],
    heating_pad: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uC628\uB3C4 \uC870\uC808\uC774 \uC548 \uB3FC\uC694", "\uD55C\uCABD\uB9CC \uB530\uB73B\uD574\uC694", "\uCEE4\uBC84\uAC00 \uCC22\uC5B4\uC84C\uC5B4\uC694"],
    humidifier: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uAE40\uC774 \uC548 \uB098\uC640\uC694", "\uAE40\uC774 \uC57D\uD574\uC694", "\uB0C4\uC0C8\uAC00 \uB098\uC694"],
    washer: ["\uBB3C\uC774 \uC548 \uBE60\uC838\uC694", "\uBB3C\uC774 \uC548 \uB098\uC640\uC694", "\uC2EC\uD558\uAC8C \uD754\uB4E4\uB824\uC694", "\uD1B5\uC774 \uC548 \uB3CC\uC544\uAC00\uC694", "\uBC14\uB2E5\uC73C\uB85C \uBB3C\uC774 \uC0C8\uC694", "\uBB38\uC774 \uC548 \uC5F4\uB824\uC694", "\uB0C4\uC0C8\uAC00 \uB098\uC694", "\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694"],
    fridge: ["\uC548 \uC2DC\uC6D0\uD574\uC694", "\uB0C9\uB3D9\uC740 \uB418\uB294\uB370 \uB0C9\uC7A5\uC774 \uC548 \uB3FC\uC694", "\uBB38\uC774 \uC798 \uC548 \uB2EB\uD600\uC694", "\uC131\uC5D0\uAC00 \uB9CE\uC774 \uAEF4\uC694", "\uBB3C\uC774 \uC0C8\uC694", "\uC18C\uB9AC\uAC00 \uCEE4\uC694", "\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694"],
    other_appliance: ["\uC804\uC6D0\uC774 \uC548 \uCF1C\uC838\uC694", "\uC774\uC0C1\uD55C \uC18C\uB9AC\uAC00 \uB098\uC694", "\uAE08\uBC29 \uAEBC\uC838\uC694", "\uC18C\uB9AC\uAC00 \uC548 \uB098\uC694", "\uC548 \uB370\uC6CC\uC838\uC694", "\uBB3C\uC774 \uC0C8\uC694", "\uD0C4 \uB0C4\uC0C8\uAC00 \uB098\uC694"],
    padding: ["\uC9C0\uD37C\uB97C \uC62C\uB824\uB3C4 \uBC8C\uC5B4\uC838\uC694", "\uC9C0\uD37C \uC774\uAC00 \uBE60\uC84C\uC5B4\uC694", "\uAD6C\uBA4D\uC774 \uB0AC\uC5B4\uC694\xB7\uCC22\uC5B4\uC84C\uC5B4\uC694", "\uD138\uC774 \uBE60\uC838\uC694"],
    jeans: ["\uAD6C\uBA4D\uC774 \uB0AC\uC5B4\uC694\xB7\uCC22\uC5B4\uC84C\uC5B4\uC694", "\uBC11\uB2E8\uC774 \uB72F\uC5B4\uC84C\uC5B4\uC694", "\uB2E8\uCD94\uAC00 \uB5A8\uC5B4\uC84C\uC5B4\uC694"],
    shirt: ["\uB2E8\uCD94\uAC00 \uB5A8\uC5B4\uC84C\uC5B4\uC694", "\uAD6C\uBA4D\uC774 \uB0AC\uC5B4\uC694\xB7\uCC22\uC5B4\uC84C\uC5B4\uC694", "\uC606\uC120 \uC2E4\uBC25\uC774 \uD480\uB838\uC5B4\uC694", "\uBCF4\uD480\uC774 \uC0DD\uACBC\uC5B4\uC694"],
    sneakers: ["\uBC11\uCC3D\uC774 \uB5A8\uC5B4\uC84C\uC5B4\uC694", "\uBC11\uCC3D\uC774 \uB2F3\uC544\uC11C \uBBF8\uB044\uB7EC\uC6CC\uC694", "\uB4A4\uAFC8\uCE58 \uC548\uCABD\uC774 \uD574\uC84C\uC5B4\uC694"],
    dress_shoes: ["\uAD7D\uC774 \uB2F3\uC558\uC5B4\uC694", "\uBC11\uCC3D\uC774 \uB5A8\uC5B4\uC84C\uC5B4\uC694", "\uAC00\uC8FD\uC774 \uAE01\uD614\uC5B4\uC694", "\uBB3C\uC774 \uC0C8\uC694"],
    bag: ["\uB048\xB7\uC190\uC7A1\uC774\uAC00 \uB04A\uC5B4\uC84C\uC5B4\uC694", "\uC9C0\uD37C\uAC00 \uACE0\uC7A5 \uB0AC\uC5B4\uC694"]
  };

  // app/src/lib/demo.ts
  function askRoute(category) {
    return category === "clothing" ? "local_shop" : "service_center";
  }
  function demoDiagnose(faults, symptom, audioSummary) {
    const text = symptom.replace(/[\s·.,!?~]/g, "");
    const top = faults.map((f) => ({ f, hits: (SYMPTOM_WORDS[f.id] ?? []).filter((w) => w.test(text)).length })).filter((s) => s.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 3);
    const item = anyItemById(faults[0].itemId);
    if (top.length === 0) {
      return { candidates: [], unsure: true, route: askRoute(item.category), observation: "", productGuess: null, priceGuess: null, label: null, mode: "demo" };
    }
    const first = top[0].f;
    return {
      candidates: top.map((s, i) => ({
        faultId: s.f.id,
        likelihood: i === 0 ? "high" : "medium",
        reason: `\uC801\uC5B4 \uC8FC\uC2E0 \uC99D\uC0C1\uC774 \u2018${s.f.symptoms[0]}\u2019 \uC99D\uC0C1\uACFC \uBE44\uC2B7\uD574\uC694.`
      })),
      unsure: false,
      route: fallbackRoute(item.category, first.diy, !!first.safety),
      observation: audioSummary ? `\uB3D9\uC601\uC0C1 \uC18C\uB9AC \uBD84\uC11D: ${audioSummary}` : "",
      productGuess: null,
      priceGuess: null,
      label: null,
      mode: "demo"
    };
  }

  // preview/src/demo.ts
  function demoDiagnose2(itemId, symptom, audioSummary) {
    return demoDiagnose(anyFaultsForItem(itemId), symptom, audioSummary);
  }

  // app/src/lib/price.ts
  function parsePrice(raw) {
    const s = raw.replace(/[\s,원]/g, "");
    if (!s) return null;
    const m = s.match(/^(?:(\d+(?:\.\d+)?)만)?(?:(\d+)천)?(\d+)?$/);
    if (!m || !m[1] && !m[2] && !m[3]) return null;
    const won2 = Math.round((m[1] ? parseFloat(m[1]) * 1e4 : 0) + (m[2] ? parseInt(m[2]) * 1e3 : 0) + (m[3] ? parseInt(m[3]) : 0));
    return won2 >= 1e3 && won2 <= 1e8 ? won2 : null;
  }
  function pickPrice(table, userPrice, aiGuess, market) {
    if (userPrice) return { min: userPrice, max: userPrice, source: "user" };
    if (aiGuess && aiGuess.min > 0 && aiGuess.min <= aiGuess.max && aiGuess.min >= table.newPriceMin / 3 && aiGuess.max <= table.newPriceMax * 3) {
      return { min: aiGuess.min, max: aiGuess.max, source: "ai" };
    }
    const ratio = market ? (market.price_min + market.price_max) / (table.newPriceMin + table.newPriceMax) : 0;
    if (market && market.price_min > 0 && market.price_max >= market.price_min && ratio >= 1 / 4 && ratio <= 4) {
      const [, m, d] = market.price_date.split("-").map(Number);
      return { min: market.price_min, max: market.price_max, source: "market", note: `${m}\uC6D4 ${d}\uC77C, \uC0C1\uD488 ${market.products.toLocaleString("ko-KR")}\uAC1C` };
    }
    return { min: table.newPriceMin, max: table.newPriceMax, source: "table" };
  }
  var PRICE_SOURCE_TEXT = {
    user: "\uC9C1\uC811 \uC801\uC5B4 \uC8FC\uC2E0 \uAC00\uACA9",
    ai: "\uC81C\uD488 \uC774\uB984\uC73C\uB85C AI\uAC00 \uCD94\uC815\uD55C \uAC00\uACA9",
    market: "\uC628\uB77C\uC778\uC5D0\uC11C \uD30C\uB294 \uAC00\uACA9 (\uAD6D\uAC00\uB370\uC774\uD130\uCC98 \uC790\uB8CC, \uB108\uBB34 \uC2F8\uAC70\uB098 \uBE44\uC2FC \uAC83\uC740 \uBE8C)",
    table: "\uC608\uC2DC \uAC00\uACA9 (\uACF5\uC2DD \uAC00\uACA9\uC774 \uC544\uB2C8\uC5D0\uC694. \uC544\uB294 \uAC00\uACA9\uC744 \uC801\uC73C\uBA74 \uADF8 \uAC00\uACA9\uC73C\uB85C \uBE44\uAD50\uD574\uC694)"
  };
  var newPriceLabel = (source) => ({ user: "\uC0B0 \uAC12", ai: "\uC0C8\uB85C \uC0AC\uB294 \uAC12 (AI \uCD94\uC815)", market: "\uC0C8\uB85C \uC0AC\uB294 \uAC12 (\uC628\uB77C\uC778 \uD310\uB9E4\uAC00)", table: "\uC0C8\uB85C \uC0AC\uB294 \uAC12 (\uC608\uC2DC \uAC00\uACA9)" })[source];

  // app/src/data/repair-shops.ts
  var PARTNER_SHOPS = [];
  function partnerLinks(category, itemId, shops = PARTNER_SHOPS) {
    return shops.filter((s) => s.categories.includes(category) && (!s.itemIds?.length || s.itemIds.includes(itemId))).map((s) => ({ label: `[\uC81C\uD734] ${s.name} (${s.area})`, url: s.url ?? `tel:${s.tel}`, tel: s.tel }));
  }
  var HOME_VISIT = [
    { label: "\uC228\uACE0\uC5D0\uC11C \uCD9C\uC7A5 \uC218\uB9AC \uAE30\uC0AC \uCC3E\uAE30", url: "https://soomgo.com" },
    { label: "\uB2F9\uADFC '\uB3D9\uB124\uC5C5\uCCB4'\uC5D0\uC11C \uC218\uB9AC \uC5C5\uCCB4 \uCC3E\uAE30", url: "https://www.daangn.com" }
  ];
  var HEAVY_ITEMS = /* @__PURE__ */ new Set(["microwave", "vacuum", "washer", "fridge"]);

  // app/src/lib/contacts.ts
  var PURCHASES = [
    { id: "store", label: "\uB9C8\uD2B8\xB7\uC804\uC790\uC81C\uD488 \uB9E4\uC7A5" },
    { id: "online", label: "\uC778\uD130\uB137 \uC1FC\uD551\uBAB0" },
    { id: "overseas", label: "\uD574\uC678 \uC9C1\uAD6C" },
    { id: "gift", label: "\uC120\uBB3C \uBC1B\uC74C" },
    { id: "unknown", label: "\uBAA8\uB984" }
  ];
  var PURCHASE_NOTE = {
    store: "\uC0B0 \uB9E4\uC7A5 \uACE0\uAC1D\uC13C\uD130\uC5D0 A/S \uC811\uC218\uB97C \uBD80\uD0C1\uD574 \uBCF4\uC138\uC694. \uC601\uC218\uC99D\uC774\uB098 \uCE74\uB4DC \uBA85\uC138\uC11C\uC5D0 \uB9E4\uC7A5 \uBC88\uD638\uAC00 \uC788\uC5B4\uC694.",
    online: "\uC1FC\uD551\uBAB0 \uC571\uC758 \uC8FC\uBB38 \uB0B4\uC5ED\uC5D0\uC11C '\uD310\uB9E4\uC790 \uBB38\uC758'\uB098 '\uACE0\uAC1D\uC13C\uD130'\uB85C A/S\uB97C \uBB3C\uC5B4\uBCF4\uC138\uC694. \uD310\uB9E4\uC790\uAC00 \uC81C\uC870\uC0AC \uC5F0\uB77D\uCC98\uB97C \uC54C\uB824 \uC918\uC694.",
    overseas: "\uD574\uC678 \uC9C1\uAD6C \uC81C\uD488\uC740 \uAD6D\uB0B4 \uC11C\uBE44\uC2A4\uC13C\uD130\uC5D0\uC11C \uC548 \uBC1B\uC544 \uC904 \uB54C\uAC00 \uB9CE\uC544\uC694. \uC0B0 \uC0AC\uC774\uD2B8\uC5D0 \uBA3C\uC800 \uBB3C\uC5B4\uBCF4\uACE0, \uC548 \uB418\uBA74 \uADFC\uCC98 \uC218\uB9AC\uC810\uC5D0 \uB9E1\uAE30\uC138\uC694.",
    gift: "\uC120\uBB3C\uD574 \uC900 \uBD84\uAED8 \uC5B4\uB514\uC11C \uC0C0\uB294\uC9C0 \uC5EC\uCB64\uBCF4\uC138\uC694. \uC0B0 \uACF3\uC744 \uC54C\uBA74 \uADF8\uACF3 \uACE0\uAC1D\uC13C\uD130\uB85C A/S\uB97C \uBD80\uD0C1\uD560 \uC218 \uC788\uC5B4\uC694."
  };
  var SAFETY_KOREA = { label: "\uC81C\uD488\uC548\uC804\uC815\uBCF4\uC13C\uD130\uC5D0\uC11C KC \uC778\uC99D\uBC88\uD638\uB85C \uD68C\uC0AC \uCC3E\uAE30", url: "https://www.safetykorea.kr" };
  function cleanTel(t) {
    const s = (t ?? "").replace(/[\s.()]/g, "").replace(/–|—/g, "-");
    if (/^1[5-9]\d{2}-?\d{4}$/.test(s) || /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(s) || /^080-?\d{3}-?\d{4}$/.test(s)) return s;
    return null;
  }
  function cleanKc(t) {
    const s = (t ?? "").trim();
    return /^[A-Za-z0-9][A-Za-z0-9-]{4,29}$/.test(s) ? s : null;
  }
  function contactSteps(input) {
    const steps = [];
    const m = makerById(input.brand);
    if (m) {
      steps.push({
        id: "maker",
        title: `\u2460 ${m.center}`,
        note: m.verified ? m.telNote : "\uC774 \uD68C\uC0AC \uC804\uD654\uBC88\uD638\uB294 \uC544\uC9C1 \uACF5\uC2DD \uD648\uD398\uC774\uC9C0\uC5D0\uC11C \uD655\uC778\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694. \uD648\uD398\uC774\uC9C0\uC5D0\uC11C \uBC88\uD638\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
        links: makerLinks(input.brand)
      });
    }
    const tel = cleanTel(input.label?.tel);
    const kc = cleanKc(input.label?.kcNumber);
    const labelMaker = input.label?.maker?.trim();
    if (!m) {
      const links = [];
      if (tel) links.push({ label: `${labelMaker || "\uB77C\uBCA8\uC5D0 \uC801\uD78C \uD68C\uC0AC"} (\uB77C\uBCA8\uC5D0\uC11C \uC77D\uC740 \uBC88\uD638)`, url: `tel:${tel}`, tel });
      links.push(SAFETY_KOREA);
      steps.push({
        id: "label",
        title: `${circled(steps.length + 1)} \uB77C\uBCA8\uC5D0 \uC801\uD78C \uC81C\uC870\uC6D0\xB7\uC218\uC785\uC6D0`,
        note: tel || labelMaker ? `\uC0AC\uC9C4 \uC18D \uB77C\uBCA8\uC5D0\uC11C ${labelMaker ? `"${labelMaker}"` : "\uC5F0\uB77D\uCC98"}\uB97C \uC77D\uC5C8\uC5B4\uC694. \uC798\uBABB \uC77D\uC5C8\uC744 \uC218 \uC788\uC73C\uB2C8 \uC804\uD654 \uAC78\uAE30 \uC804\uC5D0 \uB77C\uBCA8\uACFC \uB9DE\uB294\uC9C0 \uBD10 \uC8FC\uC138\uC694.${kc ? ` KC \uC778\uC99D\uBC88\uD638 ${kc}\uB85C\uB3C4 \uD68C\uC0AC\uB97C \uCC3E\uC744 \uC218 \uC788\uC5B4\uC694.` : ""}` : kc ? `\uB77C\uBCA8\uC5D0\uC11C KC \uC778\uC99D\uBC88\uD638 ${kc}\uB97C \uC77D\uC5C8\uC5B4\uC694. \uC544\uB798 \uC0AC\uC774\uD2B8\uC5D0\uC11C \uC774 \uBC88\uD638\uB85C \uCC3E\uC73C\uBA74 \uB9CC\uB4E0 \uD68C\uC0AC\xB7\uC218\uC785\uD55C \uD68C\uC0AC\uAC00 \uB098\uC640\uC694.` : "\uC81C\uD488 \uB4A4\uB098 \uBC11\uBA74 \uB77C\uBCA8(\uBA85\uD310)\uC5D0 '\uC81C\uC870\uC6D0'\uC774\uB098 '\uC218\uC785\uC6D0'\uACFC \uC804\uD654\uBC88\uD638\uAC00 \uC788\uC5B4\uC694. \uB77C\uBCA8 \uC0AC\uC9C4\uC744 \uC62C\uB824 \uC8FC\uC2DC\uBA74 \uC77D\uC5B4 \uB4DC\uB824\uC694. \uAE00\uC528\uAC00 \uD750\uB9AC\uBA74 KC \uC778\uC99D\uBC88\uD638\uB85C \uD68C\uC0AC\uB97C \uCC3E\uC744 \uC218 \uC788\uC5B4\uC694.",
        links
      });
    }
    if (input.purchase && input.purchase !== "unknown") {
      steps.push({ id: "purchase", title: `${circled(steps.length + 1)} \uC0B0 \uACF3\uC5D0 \uBB3C\uC5B4\uBCF4\uAE30`, note: PURCHASE_NOTE[input.purchase], links: [] });
    }
    steps.push({
      id: "nearby",
      title: `${circled(steps.length + 1)} \uADFC\uCC98 \uC218\uB9AC\uC810`,
      note: `${m ? "\uC11C\uBE44\uC2A4\uC13C\uD130\uAC00 \uBA40\uAC70\uB098 \uBCF4\uC99D\uC774 \uB05D\uB0AC\uC73C\uBA74 \uB3D9\uB124 \uC218\uB9AC\uC810\uB3C4 \uAD1C\uCC2E\uC544\uC694." : "\uC81C\uC870\uC0AC\uB97C \uCC3E\uAE30 \uC5B4\uB824\uC6B0\uBA74 \uB3D9\uB124 \uAC00\uC804 \uC218\uB9AC\uC810\uC5D0 \uB9E1\uACA8 \uBCF4\uC138\uC694."} \uB4E4\uACE0 \uAC00\uAE30 \uC5B4\uB824\uC6B0\uBA74 \uC9D1\uC73C\uB85C \uC624\uB294 \uCD9C\uC7A5 \uAE30\uC0AC\uB97C \uBD80\uB974\uC138\uC694.`,
      links: [
        ...partnerLinks(input.category ?? "appliance", input.itemId, input.partners),
        ...HEAVY_ITEMS.has(input.itemId) ? HOME_VISIT : [],
        ...m ? [centerMapLink(input.brand)] : [],
        ...mapLinks(input.itemId),
        ...HEAVY_ITEMS.has(input.itemId) ? [] : HOME_VISIT
      ]
    });
    steps.push({
      id: "last",
      title: "\uADF8\uB798\uB3C4 \uC548 \uB418\uBA74",
      note: "\uC5C5\uCCB4\uAC00 \uC5F0\uB77D\uC744 \uC548 \uBC1B\uAC70\uB098 \uC218\uB9AC\uB97C \uAC70\uBD80\uD558\uBA74 1372 \uC18C\uBE44\uC790\uC0C1\uB2F4\uC13C\uD130\uC5D0\uC11C \uC0C1\uB2F4\uD558\uACE0 \uD53C\uD574\uAD6C\uC81C\uB97C \uC2E0\uCCAD\uD560 \uC218 \uC788\uC5B4\uC694.",
      links: [CONSUMER_CENTER]
    });
    return steps;
  }
  var circled = (n) => "\u2460\u2461\u2462\u2463\u2464\u2465"[n - 1] ?? `${n}.`;

  // app/src/lib/ai-notice.ts
  var AI_NOTICE = "AI\uAC00 \uB9CC\uB4E0 \uB2F5\uBCC0\uC774\uBA70 \uD2C0\uB9B4 \uC218 \uC788\uC2B5\uB2C8\uB2E4";

  // app/src/lib/share.ts
  function buildShareText(s) {
    const lines = [`[\uACE0\uCE60\uC9C0\uB3C4] ${s.itemName}${s.symptom.trim() ? ` \u2014 ${s.symptom.trim()}` : ""}`, `\u2192 ${s.title}`];
    if (s.repairRange && s.priceRange) lines.push(`\uC608\uC0C1 \uC218\uB9AC\uBE44 ${s.repairRange} / ${s.priceLabel ?? "\uC0C8 \uC81C\uD488 \uAC00\uACA9"} ${s.priceRange}`);
    if (s.cause) lines.push(`\uC608\uC0C1 \uC6D0\uC778: ${s.cause}`);
    if (s.note) lines.push(s.note);
    if (s.contact) lines.push(`\uC5F0\uB77D\uD560 \uACF3: ${s.contact.name}${s.contact.tel ? ` ${s.contact.tel}` : ""}`);
    lines.push(s.ai ? `(${AI_NOTICE}. \uCC38\uACE0\uC6A9\uC73C\uB85C\uB9CC \uBD10 \uC8FC\uC138\uC694)` : "(\uC9D0\uC791\uD55C \uACB0\uACFC\uB77C \uCC38\uACE0\uC6A9\uC774\uC5D0\uC694)");
    return lines.join("\n");
  }
  async function shareText(text) {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        return "share";
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return "cancel";
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      return "copy";
    } catch {
      return "fail";
    }
  }

  // app/src/lib/speech.ts
  function buildSpeech(parts) {
    return [parts.title, parts.detail, parts.action && `\uD574\uC57C \uD560 \uC77C. ${parts.action}`, parts.contact && `\uC5F0\uB77D\uCC98. ${parts.contact}`].filter(Boolean).map((t) => clean(t)).join(". ");
  }
  function clean(t) {
    return t.replace(/\d{2,4}(?:-\d{3,4}){1,2}|\b1372\b/g, (m) => m.split("-").map((g) => g.split("").join(" ")).join(", ")).replace(/[()[\]"'·→~]/g, " ").replace(/\s+/g, " ").trim();
  }
  function koreanVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    return window.speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ko")) ?? null;
  }
  function speak(text, onEnd) {
    const voice = koreanVoice();
    if (!voice) return false;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = "ko-KR";
    u.rate = 0.85;
    u.onend = onEnd;
    u.onerror = onEnd;
    window.speechSynthesis.speak(u);
    return true;
  }
  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  // app/src/lib/checks.ts
  var OUTLET = [
    "\uB2E4\uB978 \uCF58\uC13C\uD2B8\uC5D0 \uBC14\uB85C \uAF42\uC544 \uBCF4\uC138\uC694. \uCF58\uC13C\uD2B8\uB098 \uBA40\uD2F0\uD0ED \uBB38\uC81C\uC77C \uC218 \uC788\uC5B4\uC694.",
    "\uBA40\uD2F0\uD0ED \uC2A4\uC704\uCE58\uAC00 \uCF1C\uC838 \uC788\uB294\uC9C0, \uCF54\uB4DC\uAC00 \uB05D\uAE4C\uC9C0 \uAF42\uD600 \uC788\uB294\uC9C0 \uBCF4\uC138\uC694."
  ];
  var CHARGER = "\uCDA9\uC804\uAE30\uC640 \uCDA9\uC804\uC120\uC744 \uB2E4\uB978 \uAC83\uC73C\uB85C \uBC14\uAFD4 \uBCF4\uC138\uC694. \uC81C\uD488\uC774 \uC544\uB2C8\uB77C \uCDA9\uC804\uC120 \uBB38\uC81C\uC77C \uC218 \uC788\uC5B4\uC694.";
  var STOP_NOW = "\uBC14\uB85C \uC804\uC6D0\uC744 \uB044\uACE0 \uCF54\uB4DC\uB97C \uBF51\uC73C\uC138\uC694. \uACE0\uCE60 \uB54C\uAE4C\uC9C0 \uB2E4\uC2DC \uCF1C\uC9C0 \uB9C8\uC138\uC694.";
  var CORDLESS = /* @__PURE__ */ new Set(["earbuds", "vacuum", "smartphone"]);
  var POWER_FAULTS = /* @__PURE__ */ new Set(["kettle-switch", "microwave-door", "hairdryer-cord", "rice-heater", "fan-motor", "airfryer-power", "heat-controller", "humid-power", "washer-power", "fridge-power", "other-power"]);
  var CHARGE_FAULTS = /* @__PURE__ */ new Set(["earbuds-case", "phone-port", "vacuum-battery", "other-battery"]);
  var NEVER_PLUG = /* @__PURE__ */ new Set(["kettle-leak", "heat-wire", "washer-leak", "fridge-drain", "other-leak", "other-burning"]);
  var squeeze = (s) => s.replace(/\s/g, "");
  var DANGER = /탄내|탄냄새|타는냄새|타는듯|탔|연기|불꽃|스파크|불이(났|붙)|감전|찌릿|부풀/;
  var WET = /물.{0,6}(새|샘|샌|쏟|빠)|누수|젖/;
  var BAD_CORD = /(선|줄|코드).{0,8}(움직|구부|만지|흔들|꺾|벗겨|끊)/;
  var NO_POWER2 = /전원|안켜|켜지지않|꺼져|꺼짐|반응이?없|먹통|작동(을|이|도)?안|안돌아|불.{0,2}안들/;
  var NO_CHARGE = /충전|안켜|켜지지않|전원/;
  var isDanger = (category, symptom) => category === "appliance" && DANGER.test(squeeze(symptom));
  function firstChecks(input) {
    const { category, itemId, fault } = input, s = squeeze(input.symptom);
    if (isDanger(category, s)) return [STOP_NOW];
    const own = fault ? [/확인$/.test(fault.check) ? `${fault.check}\uD574 \uBCF4\uC138\uC694.` : `${fault.check}.`] : [];
    if (category !== "appliance") return own;
    const noPlug = own.filter((x) => !x.includes("\uCF58\uC13C\uD2B8"));
    if (fault && NEVER_PLUG.has(fault.id) || WET.test(s)) return noPlug;
    if (CORDLESS.has(itemId)) return fault && CHARGE_FAULTS.has(fault.id) || NO_CHARGE.test(s) ? [CHARGER, ...own] : own;
    if (BAD_CORD.test(s)) return noPlug;
    if (fault && CHARGE_FAULTS.has(fault.id)) return [CHARGER, ...own];
    if (!(fault && POWER_FAULTS.has(fault.id)) && !NO_POWER2.test(s)) return own;
    return [...OUTLET, ...noPlug];
  }
  return __toCommonJS(entry_exports);
})();
