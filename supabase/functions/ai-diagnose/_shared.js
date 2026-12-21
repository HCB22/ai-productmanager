// 자동 생성 파일: build.sh로 만들어요. 직접 고치지 마세요.

// ../../../app/src/data/faults.ts
var ITEMS = [
  { id: "earbuds", category: "appliance", name: "\uBB34\uC120 \uC774\uC5B4\uD3F0", newPriceMin: 5e4, newPriceMax: 25e4 },
  { id: "kettle", category: "appliance", name: "\uC804\uAE30\uD3EC\uD2B8", newPriceMin: 2e4, newPriceMax: 6e4 },
  { id: "microwave", category: "appliance", name: "\uC804\uC790\uB808\uC778\uC9C0", newPriceMin: 9e4, newPriceMax: 25e4 },
  { id: "hairdryer", category: "appliance", name: "\uB4DC\uB77C\uC774\uAE30", newPriceMin: 2e4, newPriceMax: 15e4 },
  { id: "vacuum", category: "appliance", name: "\uBB34\uC120 \uCCAD\uC18C\uAE30", newPriceMin: 15e4, newPriceMax: 7e5 },
  { id: "smartphone", category: "appliance", name: "\uD734\uB300\uD3F0", newPriceMin: 2e5, newPriceMax: 15e5 },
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
var ELEC = "\uC804\uAE30 \uC81C\uD488 \uB0B4\uBD80 \uBD84\uD574\uB294 \uAC10\uC804\xB7\uD654\uC7AC \uC704\uD5D8\uC774 \uC788\uC5B4\uC694. \uC804\uBB38\uAC00\uC5D0\uAC8C \uB9E1\uAE30\uC138\uC694.";
var FAULTS = [
  // 무선 이어폰
  { id: "earbuds-one-side", itemId: "earbuds", name: "\uD55C\uCABD \uC720\uB2DB \uBC30\uD130\uB9AC\xB7\uC2A4\uD53C\uCEE4 \uACE0\uC7A5", symptoms: ["\uD55C\uCABD\uB9CC \uC548 \uB4E4\uB9BC", "\uD55C\uCABD \uC18C\uB9AC \uC791\uC74C"], check: "\uCF00\uC774\uC2A4\uC5D0 \uB123\uACE0 \uCD08\uAE30\uD654(\uD398\uC5B4\uB9C1 \uC7AC\uC124\uC815)\uD574\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 9e4 },
  { id: "earbuds-mesh", itemId: "earbuds", name: "\uC2A4\uD53C\uCEE4\uB9DD \uC774\uBB3C\uC9C8 \uB9C9\uD798", symptoms: ["\uC18C\uB9AC \uC791\uC74C", "\uBA39\uBA39\uD568"], check: "\uC2A4\uD53C\uCEE4\uB9DD\uC5D0 \uADC0\uC9C0\xB7\uBA3C\uC9C0\uAC00 \uBCF4\uC774\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 1e4, supplies: ["\uC774\uC5B4\uD3F0 \uCCAD\uC18C \uD0A4\uD2B8", "\uBD80\uB4DC\uB7EC\uC6B4 \uC194", "\uC54C\uCF54\uC62C \uC19C"] },
  { id: "earbuds-case", itemId: "earbuds", name: "\uCDA9\uC804 \uCF00\uC774\uC2A4 \uC811\uC810 \uBD88\uB7C9", symptoms: ["\uCDA9\uC804 \uC548 \uB428", "\uCF00\uC774\uC2A4 \uBD88 \uC548 \uB4E4\uC5B4\uC634"], check: "\uCF00\uC774\uC2A4 \uC548\uCABD \uAE08\uC18D \uC811\uC810\uC744 \uB9C8\uB978 \uBA74\uBD09\uC73C\uB85C \uB2E6\uC544 \uBCF4\uAE30", diy: "easy", repairMin: 0, repairMax: 6e4, supplies: ["\uBA74\uBD09", "\uBB34\uC218 \uC54C\uCF54\uC62C"] },
  // 전기포트
  { id: "kettle-switch", itemId: "kettle", name: "\uC804\uC6D0 \uC2A4\uC704\uCE58 \uACE0\uC7A5", symptoms: ["\uC2A4\uC704\uCE58 \uC548 \uB20C\uB9BC", "\uC804\uC6D0 \uC548 \uCF1C\uC9D0"], check: "\uB2E4\uB978 \uCF58\uC13C\uD2B8\uC5D0 \uAF42\uC544\uB3C4 \uAC19\uC740\uC9C0 \uD655\uC778", diy: "pro", repairMin: 1e4, repairMax: 25e3, safety: ELEC },
  { id: "kettle-scale", itemId: "kettle", name: "\uBB3C\uB54C(\uC11D\uD68C) \uC313\uC784", symptoms: ["\uC18C\uC74C", "\uB2A6\uAC8C \uB053\uC74C", "\uD558\uC580 \uAC00\uB8E8"], check: "\uB0B4\uBD80 \uBC14\uB2E5\uC5D0 \uD558\uC580 \uBB3C\uB54C\uAC00 \uC788\uB294\uC9C0 \uD655\uC778 (\uAD6C\uC5F0\uC0B0 \uC138\uCC99)", diy: "easy", repairMin: 0, repairMax: 3e3, supplies: ["\uAD6C\uC5F0\uC0B0"] },
  { id: "kettle-leak", itemId: "kettle", name: "\uBC14\uB2E5 \uB204\uC218", symptoms: ["\uBB3C \uC0D8", "\uBC14\uB2E5 \uC816\uC74C"], check: "\uBB3C\uC744 \uB123\uACE0 \uD734\uC9C0 \uC704\uC5D0 \uC62C\uB824 \uC5B4\uB514\uC11C \uC0C8\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 15e3, repairMax: 3e4, safety: ELEC },
  // 전자레인지
  { id: "microwave-magnetron", itemId: "microwave", name: "\uB9C8\uADF8\uB124\uD2B8\uB860 \uACE0\uC7A5", symptoms: ["\uC548 \uB370\uC6CC\uC9D0", "\uB3CC\uC544\uAC00\uB294\uB370 \uC548 \uB728\uAC70\uC6C0"], check: "\uBB3C \uD55C \uCEF5\uC744 1\uBD84 \uB3CC\uB824 \uC628\uB3C4\uAC00 \uC624\uB974\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 6e4, repairMax: 12e4, safety: "\uC804\uC790\uB808\uC778\uC9C0 \uB0B4\uBD80\uC5D0\uB294 \uC804\uC6D0\uC744 \uAEBC\uB3C4 \uACE0\uC804\uC555\uC774 \uB0A8\uC544 \uC788\uC5B4\uC694. \uC808\uB300 \uBD84\uD574\uD558\uC9C0 \uB9C8\uC138\uC694." },
  { id: "microwave-turntable", itemId: "microwave", name: "\uD68C\uC804 \uC811\uC2DC \uBAA8\uD130\xB7\uB864\uB7EC \uACE0\uC7A5", symptoms: ["\uC811\uC2DC \uC548 \uB3CE", "\uB35C\uCEF9\uAC70\uB9BC"], check: "\uC811\uC2DC\uC640 \uB864\uB7EC\uB97C \uBE7C\uC11C \uB2E4\uC2DC \uB07C\uC6CC \uBCF4\uAE30", diy: "easy", repairMin: 0, repairMax: 3e4, supplies: ["\uC804\uC790\uB808\uC778\uC9C0 \uD68C\uC804 \uB864\uB7EC \uB9C1", "\uC804\uC790\uB808\uC778\uC9C0 \uD68C\uC804 \uC811\uC2DC"] },
  { id: "microwave-door", itemId: "microwave", name: "\uBB38 \uC2A4\uC704\uCE58(\uB3C4\uC5B4 \uB798\uCE58) \uACE0\uC7A5", symptoms: ["\uC791\uB3D9 \uC548 \uD568", "\uBB38 \uB2EB\uC544\uB3C4 \uC2DC\uC791 \uC548 \uB428"], check: "\uBB38\uC744 \uC138\uAC8C \uB2EB\uC558\uC744 \uB54C\uB9CC \uC791\uB3D9\uD558\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 6e4, safety: ELEC },
  // 드라이기
  { id: "hairdryer-cord", itemId: "hairdryer", name: "\uC804\uC120 \uB2E8\uC120", symptoms: ["\uAC00\uB054 \uAEBC\uC9D0", "\uC120 \uC6C0\uC9C1\uC774\uBA74 \uCF1C\uC9D0"], check: "\uC120\uC744 \uAD6C\uBD80\uB9B4 \uB54C \uAEBC\uC9C0\uB294\uC9C0 \uD655\uC778 (\uD655\uC778 \uD6C4 \uBC14\uB85C \uC0AC\uC6A9 \uC911\uC9C0)", diy: "pro", repairMin: 15e3, repairMax: 3e4, safety: ELEC },
  { id: "hairdryer-filter", itemId: "hairdryer", name: "\uD761\uC785\uAD6C \uD544\uD130 \uBA3C\uC9C0 \uB9C9\uD798", symptoms: ["\uB728\uAC70\uC6B4 \uB0C4\uC0C8", "\uBC14\uB78C \uC57D\uD568", "\uC790\uB3D9 \uAEBC\uC9D0"], check: "\uB4A4\uCABD \uD761\uC785\uAD6C\uC5D0 \uBA3C\uC9C0\uAC00 \uC313\uC600\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 0, supplies: ["\uBD80\uB4DC\uB7EC\uC6B4 \uC194"] },
  { id: "hairdryer-heater", itemId: "hairdryer", name: "\uD788\uD130 \uC5F4\uC120 \uACE0\uC7A5", symptoms: ["\uCC2C\uBC14\uB78C\uB9CC \uB098\uC634"], check: "\uC628\uB3C4 \uBC84\uD2BC\uC744 \uBC14\uAFD4\uB3C4 \uCC2C\uBC14\uB78C\uC778\uC9C0 \uD655\uC778", diy: "pro", repairMin: 2e4, repairMax: 4e4, safety: ELEC },
  // 무선 청소기
  { id: "vacuum-battery", itemId: "vacuum", name: "\uBC30\uD130\uB9AC \uC218\uBA85 \uC800\uD558", symptoms: ["\uAE08\uBC29 \uAEBC\uC9D0", "\uC0AC\uC6A9 \uC2DC\uAC04 \uC9E7\uC74C"], check: "\uC644\uCDA9 \uD6C4 \uC0AC\uC6A9 \uC2DC\uAC04\uC774 \uCC98\uC74C\uBCF4\uB2E4 \uC808\uBC18 \uC774\uD558\uC778\uC9C0 \uD655\uC778", diy: "easy", repairMin: 5e4, repairMax: 15e4, supplies: ["\uBB34\uC120\uCCAD\uC18C\uAE30 \uD638\uD658 \uBC30\uD130\uB9AC"] },
  { id: "vacuum-brush", itemId: "vacuum", name: "\uBE0C\uB7EC\uC2DC \uBA38\uB9AC\uCE74\uB77D \uC5C9\uD0B4", symptoms: ["\uBE0C\uB7EC\uC2DC \uC548 \uB3CE", "\uD761\uC785 \uC57D\uD568"], check: "\uD5E4\uB4DC\uB97C \uBD84\uB9AC\uD574 \uBE0C\uB7EC\uC2DC\uC5D0 \uBA38\uB9AC\uCE74\uB77D\uC774 \uAC10\uACBC\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 4e4, supplies: ["\uAC00\uC704", "\uCCAD\uC18C\uAE30 \uBE0C\uB7EC\uC2DC \uAD50\uCCB4\uC6A9"] },
  { id: "vacuum-filter", itemId: "vacuum", name: "\uD544\uD130 \uB9C9\uD798", symptoms: ["\uD761\uC785 \uC57D\uD568", "\uC18C\uC74C \uD07C", "\uC774\uC0C1\uD55C \uC18C\uB9AC"], check: "\uBA3C\uC9C0\uD1B5 \uD544\uD130\uB97C \uBE7C\uC11C \uBB3C\uC138\uCC99 \uD6C4 \uC644\uC804\uD788 \uB9D0\uB9AC\uAE30", diy: "easy", repairMin: 0, repairMax: 25e3, supplies: ["\uBB34\uC120\uCCAD\uC18C\uAE30 \uD544\uD130 \uAD50\uCCB4\uC6A9"] },
  // 휴대폰
  { id: "phone-screen", itemId: "smartphone", name: "\uD654\uBA74(\uC561\uC815) \uAE68\uC9D0", symptoms: ["\uD654\uBA74 \uAE68\uC9D0", "\uAE08 \uAC10", "\uD130\uCE58 \uC548 \uB428"], check: "\uD654\uBA74\uC5D0 \uAE08\uC774 \uAC14\uAC70\uB098 \uD130\uCE58\uAC00 \uC548 \uB418\uB294 \uACF3\uC774 \uC788\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 15e4, repairMax: 4e5 },
  { id: "phone-battery", itemId: "smartphone", name: "\uBC30\uD130\uB9AC \uC218\uBA85 \uC800\uD558", symptoms: ["\uAE08\uBC29 \uAEBC\uC9D0", "\uBC30\uD130\uB9AC \uBE68\uB9AC \uB2F3\uC74C", "\uB728\uAC70\uC6CC\uC9D0"], check: "\uC124\uC815\uC758 \uBC30\uD130\uB9AC \uBA54\uB274\uC5D0\uC11C \uBC30\uD130\uB9AC \uC0C1\uD0DC(\uC131\uB2A5)\uAC00 80% \uC544\uB798\uC778\uC9C0 \uD655\uC778", diy: "pro", repairMin: 5e4, repairMax: 13e4, safety: "\uBC30\uD130\uB9AC\uAC00 \uBD80\uD480\uC5C8\uC73C\uBA74 \uBC14\uB85C \uC4F0\uC9C0 \uB9D0\uACE0 \uC11C\uBE44\uC2A4\uC13C\uD130\uC5D0 \uAC00\uC838\uAC00\uC138\uC694. \uB204\uB974\uAC70\uB098 \uB72F\uC9C0 \uB9C8\uC138\uC694." },
  { id: "phone-port", itemId: "smartphone", name: "\uCDA9\uC804 \uB2E8\uC790 \uBA3C\uC9C0 \uB9C9\uD798", symptoms: ["\uCDA9\uC804 \uC548 \uB428", "\uC120 \uD754\uB4E4\uBA74 \uCDA9\uC804\uB428"], check: "\uCDA9\uC804 \uAD6C\uBA4D \uC548\uC5D0 \uBA3C\uC9C0\uAC00 \uC788\uB294\uC9C0 \uBD88\uBE5B\uC73C\uB85C \uBE44\uCDB0 \uBCF4\uAE30 (\uD540\xB7\uC1E0\uBD99\uC774\uB85C \uC464\uC2DC\uC9C0 \uB9C8\uC138\uC694)", diy: "easy", repairMin: 0, repairMax: 5e4, supplies: ["\uD734\uB300\uD3F0 \uCDA9\uC804\uB2E8\uC790 \uCCAD\uC18C \uC194"] },
  // 전기밥솥
  { id: "rice-gasket", itemId: "rice_cooker", name: "\uB69C\uAED1 \uACE0\uBB34\uD328\uD0B9 \uB0A1\uC74C", symptoms: ["\uAE40 \uC0D8", "\uB69C\uAED1\uC5D0\uC11C \uAE40 \uB098\uC634", "\uBC25 \uC124\uC775\uC74C"], check: "\uB69C\uAED1 \uC548\uCABD \uACE0\uBB34\uD328\uD0B9\uC774 \uB531\uB531\uD558\uAC70\uB098 \uCC22\uC5B4\uC84C\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 5e3, repairMax: 2e4, supplies: ["\uBC25\uC1A5 \uACE0\uBB34\uD328\uD0B9"] },
  { id: "rice-pot", itemId: "rice_cooker", name: "\uB0B4\uC1A5 \uCF54\uD305 \uBC97\uACA8\uC9D0", symptoms: ["\uBC25 \uB20C\uC5B4\uBD99\uC74C", "\uCF54\uD305 \uBC97\uACA8\uC9D0"], check: "\uB0B4\uC1A5 \uBC14\uB2E5\uC5D0 \uCF54\uD305\uC774 \uBC97\uACA8\uC9C4 \uACF3\uC774 \uC788\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 3e4, repairMax: 8e4, supplies: ["\uBC25\uC1A5 \uB0B4\uC1A5"] },
  { id: "rice-heater", itemId: "rice_cooker", name: "\uAC00\uC5F4 \uBD80\uD488\xB7\uC13C\uC11C \uACE0\uC7A5", symptoms: ["\uBC25 \uC548 \uB428", "\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uC5D0\uB7EC \uD45C\uC2DC"], check: "\uD654\uBA74\uC5D0 \uC5D0\uB7EC \uBC88\uD638\uAC00 \uB728\uBA74 \uC801\uC5B4 \uB450\uAE30 (\uC11C\uBE44\uC2A4\uC13C\uD130\uC5D0 \uC54C\uB824 \uC8FC\uC138\uC694)", diy: "pro", repairMin: 3e4, repairMax: 1e5, safety: ELEC },
  // 선풍기
  { id: "fan-motor", itemId: "fan", name: "\uBAA8\uD130 \uCD95 \uBED1\uBED1\uD568\xB7\uBAA8\uD130 \uACE0\uC7A5", symptoms: ["\uB0A0\uAC1C \uB290\uB9BC", "\uC548 \uB3CC\uC544\uAC10", "\uD0C4 \uB0C4\uC0C8"], check: "\uC804\uC6D0\uC744 \uBF51\uACE0 \uB0A0\uAC1C\uB97C \uC190\uC73C\uB85C \uB3CC\uB824 \uBED1\uBED1\uD55C\uC9C0 \uD655\uC778 (\uD0C4 \uB0C4\uC0C8\uAC00 \uB098\uBA74 \uBC14\uB85C \uC0AC\uC6A9 \uC911\uC9C0)", diy: "pro", repairMin: 15e3, repairMax: 4e4, safety: ELEC },
  { id: "fan-swing", itemId: "fan", name: "\uD68C\uC804(\uC88C\uC6B0) \uC548 \uB428", symptoms: ["\uD68C\uC804 \uC548 \uB428", "\uACE0\uAC1C \uC548 \uB3CC\uC544\uAC10"], check: "\uD68C\uC804 \uBC84\uD2BC\uC774\uB098 \uBA38\uB9AC \uC704 \uD68C\uC804 \uC190\uC7A1\uC774\uAC00 \uB20C\uB824 \uC788\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 0, repairMax: 25e3 },
  { id: "fan-blade", itemId: "fan", name: "\uB0A0\uAC1C \uD754\uB4E4\uB9BC\xB7\uAE08 \uAC10", symptoms: ["\uC18C\uC74C", "\uB35C\uB35C\uAC70\uB9BC", "\uD754\uB4E4\uB9BC"], check: "\uB0A0\uAC1C \uACE0\uC815 \uCEA1\uC744 \uB05D\uAE4C\uC9C0 \uC870\uC600\uB294\uC9C0, \uB0A0\uAC1C\uC5D0 \uAE08\uC774 \uAC14\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 15e3, supplies: ["\uC120\uD48D\uAE30 \uB0A0\uAC1C"] },
  // 에어프라이어
  { id: "airfryer-basket", itemId: "airfryer", name: "\uBC14\uC2A4\uCF13 \uCF54\uD305 \uBC97\uACA8\uC9D0", symptoms: ["\uCF54\uD305 \uBC97\uACA8\uC9D0", "\uC74C\uC2DD \uB20C\uC5B4\uBD99\uC74C"], check: "\uBC14\uC2A4\uCF13 \uBC14\uB2E5 \uCF54\uD305\uC774 \uBC97\uACA8\uC838 \uC1E0\uAC00 \uBCF4\uC774\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 15e3, repairMax: 4e4, supplies: ["\uC5D0\uC5B4\uD504\uB77C\uC774\uC5B4 \uBC14\uC2A4\uCF13"] },
  { id: "airfryer-heater", itemId: "airfryer", name: "\uC5F4\uC120 \uACE0\uC7A5", symptoms: ["\uC548 \uB728\uAC70\uC6C0", "\uC548 \uC775\uC74C"], check: "5\uBD84 \uC608\uC5F4\uD55C \uB4A4\uC5D0\uB3C4 \uC548\uCABD\uC774 \uB530\uB73B\uD574\uC9C0\uC9C0 \uC54A\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 25e3, repairMax: 6e4, safety: ELEC },
  { id: "airfryer-power", itemId: "airfryer", name: "\uC804\uC6D0\xB7\uD0C0\uC774\uBA38 \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uD0C0\uC774\uBA38 \uC548 \uB3CC\uC544\uAC10"], check: "\uBC14\uC2A4\uCF13\uC744 \uB05D\uAE4C\uC9C0 \uBC00\uC5B4 \uB123\uC5C8\uB294\uC9C0 \uD655\uC778 (\uB35C \uB4E4\uC5B4\uAC00\uBA74 \uC548 \uCF1C\uC838\uC694)", diy: "pro", repairMin: 15e3, repairMax: 4e4, safety: ELEC },
  // 전기장판·전기요
  { id: "heat-controller", itemId: "heating_pad", name: "\uC628\uB3C4\uC870\uC808\uAE30 \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uC628\uB3C4 \uC870\uC808 \uC548 \uB428", "\uBD88 \uC548 \uB4E4\uC5B4\uC634"], check: "\uC870\uC808\uAE30\uB97C \uC7A5\uD310 \uC5F0\uACB0 \uBD80\uBD84\uC5D0 \uB05D\uAE4C\uC9C0 \uAF42\uC558\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 15e3, repairMax: 4e4, safety: "\uAC19\uC740 \uD68C\uC0AC\xB7\uAC19\uC740 \uBAA8\uB378\uC758 \uC815\uD488 \uC870\uC808\uAE30\uB9CC \uC4F0\uC138\uC694. \uB9DE\uC9C0 \uC54A\uB294 \uC870\uC808\uAE30\uB294 \uBD88\uC774 \uB0A0 \uC218 \uC788\uC5B4\uC694.", supplies: ["\uC804\uAE30\uC7A5\uD310 \uC628\uB3C4\uC870\uC808\uAE30"] },
  { id: "heat-wire", itemId: "heating_pad", name: "\uC5F4\uC120 \uB04A\uC5B4\uC9D0", symptoms: ["\uD55C\uCABD\uB9CC \uB530\uB73B\uD568", "\uC77C\uBD80 \uCC28\uAC00\uC6C0", "\uD0C4 \uB0C4\uC0C8"], check: "\uD0C4 \uC790\uAD6D\uC774\uB098 \uB0C4\uC0C8\uAC00 \uC788\uB294\uC9C0 \uB208\uC73C\uB85C\uB9CC \uD655\uC778\uD558\uACE0, \uC788\uC73C\uBA74 \uBC14\uB85C \uCF54\uB4DC\uB97C \uBF51\uAE30", diy: "pro", repairMin: 3e4, repairMax: 8e4, safety: "\uC5F4\uC120\uC774 \uB04A\uC5B4\uC9C4 \uC7A5\uD310\uC740 \uBD88\uC774 \uB0A0 \uC218 \uC788\uC5B4\uC694. \uC9C1\uC811 \uACE0\uCE58\uC9C0 \uB9D0\uACE0 \uBC14\uB85C \uC0AC\uC6A9\uC744 \uBA48\uCD94\uC138\uC694." },
  { id: "heat-cover", itemId: "heating_pad", name: "\uCEE4\uBC84 \uCC22\uC5B4\uC9D0\xB7\uC5BC\uB8E9", symptoms: ["\uCEE4\uBC84 \uCC22\uC5B4\uC9D0", "\uC5BC\uB8E9"], check: "\uAC89 \uCEE4\uBC84\uB9CC \uC0C1\uD588\uB294\uC9C0, \uC548\uCABD \uC5F4\uC120\uC774 \uBCF4\uC774\uB294\uC9C0 \uD655\uC778 (\uC5F4\uC120\uC774 \uBCF4\uC774\uBA74 \uC0AC\uC6A9 \uC911\uC9C0)", diy: "easy", repairMin: 1e4, repairMax: 4e4, supplies: ["\uC804\uAE30\uC7A5\uD310 \uCEE4\uBC84"] },
  // 가습기
  { id: "humid-scale", itemId: "humidifier", name: "\uBB3C\uB54C\xB7\uBB3C\uACF0\uD321\uC774", symptoms: ["\uBD84\uBB34 \uC57D\uD568", "\uB0C4\uC0C8", "\uD558\uC580 \uAC00\uB8E8"], check: "\uBB3C\uD1B5\uACFC \uC9C4\uB3D9\uD310\uC5D0 \uD558\uC580 \uBB3C\uB54C\uB098 \uBB3C\uACF0\uD321\uC774\uAC00 \uC788\uB294\uC9C0 \uD655\uC778 (\uAD6C\uC5F0\uC0B0 \uC138\uCC99)", diy: "easy", repairMin: 0, repairMax: 5e3, supplies: ["\uAD6C\uC5F0\uC0B0", "\uAC00\uC2B5\uAE30 \uCCAD\uC18C \uC194"] },
  { id: "humid-transducer", itemId: "humidifier", name: "\uC9C4\uB3D9\uC790(\uCD08\uC74C\uD30C\uD310) \uACE0\uC7A5", symptoms: ["\uBD84\uBB34 \uC548 \uB428", "\uAE40 \uC548 \uB098\uC634"], check: "\uBB3C\uC774 \uCDA9\uBD84\uD55C\uB370\uB3C4 \uAE40\uC774 \uC804\uD600 \uC548 \uB098\uC624\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 1e4, repairMax: 3e4, safety: "\uAC08\uC544 \uB07C\uC6B8 \uB54C\uB294 \uAF2D \uC804\uC6D0 \uCF54\uB4DC\uB97C \uBF51\uACE0 \uBB3C\uC744 \uBE44\uC6B4 \uB4A4\uC5D0 \uD558\uC138\uC694.", supplies: ["\uAC00\uC2B5\uAE30 \uC9C4\uB3D9\uC790"] },
  { id: "humid-power", itemId: "humidifier", name: "\uC804\uC6D0\xB7\uBB3C \uAC10\uC9C0 \uC13C\uC11C \uACE0\uC7A5", symptoms: ["\uC804\uC6D0 \uC548 \uCF1C\uC9D0", "\uBD88 \uAE5C\uBE61\uC784"], check: "\uBB3C\uD1B5\uC744 \uB05D\uAE4C\uC9C0 \uB07C\uC6E0\uB294\uC9C0, \uBB3C\uC774 \uCDA9\uBD84\uD55C\uC9C0 \uD655\uC778", diy: "pro", repairMin: 15e3, repairMax: 4e4, safety: ELEC },
  // 패딩
  { id: "padding-zipper-slider", itemId: "padding", name: "\uC9C0\uD37C \uC2AC\uB77C\uC774\uB354(\uACE0\uB9AC) \uBC8C\uC5B4\uC9D0", symptoms: ["\uC9C0\uD37C \uC62C\uB824\uB3C4 \uBC8C\uC5B4\uC9D0"], check: "\uC2AC\uB77C\uC774\uB354 \uC591\uC606\uC744 \uD39C\uCE58\uB85C \uC0B4\uC9DD \uC870\uC5EC \uBCF4\uAE30", diy: "easy", repairMin: 5e3, repairMax: 1e4, supplies: ["\uB871\uB178\uC988 \uD39C\uCE58", "\uC9C0\uD37C \uC2AC\uB77C\uC774\uB354 \uAD50\uCCB4 \uD0A4\uD2B8"] },
  { id: "padding-zipper-full", itemId: "padding", name: "\uC9C0\uD37C \uC804\uCCB4 \uAD50\uCCB4 \uD544\uC694", symptoms: ["\uC774\uAC00 \uBE60\uC9D0", "\uC9C0\uD37C \uB04A\uC5B4\uC9D0"], check: "\uC9C0\uD37C \uC774\uBE68\uC774 \uBE60\uC9C0\uAC70\uB098 \uBD80\uB7EC\uC84C\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 15e3, repairMax: 35e3 },
  { id: "padding-tear", itemId: "padding", name: "\uAC89\uAC10 \uCC22\uC5B4\uC9D0\xB7\uD138 \uBE60\uC9D0", symptoms: ["\uAD6C\uBA4D", "\uD138 \uBE60\uC9D0"], check: "\uCC22\uC5B4\uC9C4 \uAE38\uC774\uAC00 3cm \uC774\uD558\uBA74 \uC218\uC120 \uD328\uCE58\uB85C \uAC00\uB2A5", diy: "easy", repairMin: 3e3, repairMax: 2e4, supplies: ["\uD328\uB529 \uC218\uC120 \uD328\uCE58", "\uB2E4\uB9AC\uBBF8 \uC811\uCC29 \uD328\uCE58"] },
  // 청바지
  { id: "jeans-knee", itemId: "jeans", name: "\uBB34\uB98E\xB7\uD5C8\uBC85\uC9C0 \uAD6C\uBA4D", symptoms: ["\uAD6C\uBA4D", "\uD574\uC9D0"], check: "\uAD6C\uBA4D \uC8FC\uBCC0 \uC6D0\uB2E8\uC774 \uC587\uC544\uC84C\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 8e3, repairMax: 2e4, supplies: ["\uCCAD\uBC14\uC9C0 \uC218\uC120 \uD328\uCE58", "\uB2E4\uB9AC\uBBF8 \uC811\uCC29 \uD328\uCE58"] },
  { id: "jeans-hem", itemId: "jeans", name: "\uBC11\uB2E8 \uD574\uC9D0\xB7\uAE30\uC7A5 \uC218\uC120", symptoms: ["\uBC11\uB2E8 \uB72F\uC5B4\uC9D0", "\uAE38\uC774"], check: "\uBC11\uB2E8 \uC2E4\uBC25\uC774 \uD480\uB838\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 5e3, repairMax: 1e4, supplies: ["\uBC14\uB290\uC9C8 \uC138\uD2B8", "\uCCAD\uBC14\uC9C0 \uC2E4"] },
  { id: "jeans-button", itemId: "jeans", name: "\uB2E8\uCD94\xB7\uB9AC\uBCB3 \uBE60\uC9D0", symptoms: ["\uB2E8\uCD94 \uB5A8\uC5B4\uC9D0"], check: "\uB5A8\uC5B4\uC9C4 \uB2E8\uCD94\uAC00 \uC788\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 3e3, repairMax: 7e3, supplies: ["\uCCAD\uBC14\uC9C0 \uB2E8\uCD94 \uAD50\uCCB4 \uD0A4\uD2B8", "\uB9DD\uCE58"] },
  // 셔츠·니트
  { id: "shirt-button", itemId: "shirt", name: "\uB2E8\uCD94 \uB5A8\uC5B4\uC9D0", symptoms: ["\uB2E8\uCD94 \uC5C6\uC74C"], check: "\uC5EC\uBD84 \uB2E8\uCD94\uAC00 \uC548\uCABD \uB77C\uBCA8\uC5D0 \uB2EC\uB824 \uC788\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 1e3, repairMax: 3e3, supplies: ["\uBC14\uB290\uC9C8 \uC138\uD2B8", "\uC154\uCE20 \uB2E8\uCD94"] },
  { id: "shirt-seam", itemId: "shirt", name: "\uC194\uAE30(\uBC15\uC74C\uC9C8) \uB72F\uC5B4\uC9D0", symptoms: ["\uC606\uC120 \uD130\uC9D0", "\uACA8\uB4DC\uB791\uC774 \uAD6C\uBA4D"], check: "\uC6D0\uB2E8\uC740 \uBA40\uCA61\uD558\uACE0 \uC2E4\uB9CC \uD480\uB838\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 3e3, repairMax: 8e3, supplies: ["\uBC14\uB290\uC9C8 \uC138\uD2B8"] },
  { id: "shirt-pilling", itemId: "shirt", name: "\uBCF4\uD480", symptoms: ["\uBCF4\uD480", "\uD138\uBB49\uCE68"], check: "\uBCF4\uD480 \uC81C\uAC70\uAE30\uB85C \uD55C \uBD80\uBD84\uB9CC \uC2DC\uD5D8\uD574 \uBCF4\uAE30", diy: "easy", repairMin: 0, repairMax: 5e3, supplies: ["\uBCF4\uD480 \uC81C\uAC70\uAE30"] },
  // 운동화
  { id: "sneakers-sole", itemId: "sneakers", name: "\uBC11\uCC3D \uB5A8\uC5B4\uC9D0", symptoms: ["\uBC11\uCC3D \uBC8C\uC5B4\uC9D0", "\uC785 \uBC8C\uB9BC"], check: "\uBC11\uCC3D\uC774 \uC55E\uCF54\uB9CC \uB5A8\uC5B4\uC84C\uB294\uC9C0 \uC804\uCCB4\uC778\uC9C0 \uD655\uC778", diy: "normal", repairMin: 1e4, repairMax: 3e4, supplies: ["\uC2E0\uBC1C \uC804\uC6A9 \uC811\uCC29\uC81C", "\uC9D1\uAC8C"] },
  { id: "sneakers-heel", itemId: "sneakers", name: "\uB4A4\uAFC8\uCE58 \uC548\uAC10 \uD574\uC9D0", symptoms: ["\uB4A4\uAFC8\uCE58 \uAD6C\uBA4D", "\uC548\uAC10 \uCC22\uC5B4\uC9D0"], check: "\uC548\uCABD \uB4A4\uAFC8\uCE58 \uCC9C\uC774 \uCC22\uC5B4\uC84C\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 1e4, repairMax: 25e3 },
  { id: "sneakers-wear", itemId: "sneakers", name: "\uBC11\uCC3D \uB9C8\uBAA8", symptoms: ["\uBC11\uCC3D \uB2F3\uC74C", "\uBBF8\uB044\uB7EC\uC6C0"], check: "\uBC11\uCC3D \uBB34\uB2AC\uAC00 \uAC70\uC758 \uC5C6\uC5B4\uC84C\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 3e4, repairMax: 6e4 },
  // 구두
  { id: "shoes-heel", itemId: "dress_shoes", name: "\uAD7D(\uB4A4\uCD95) \uB2F3\uC74C", symptoms: ["\uAD7D \uB2F3\uC74C", "\uB4A4\uCD95 \uB2F3\uC74C", "\uB531\uB531 \uC18C\uB9AC"], check: "\uB4A4\uCD95 \uACE0\uBB34\uAC00 \uBE44\uC2A4\uB4EC\uD788 \uB2F3\uC558\uB294\uC9C0 \uD655\uC778", diy: "pro", repairMin: 8e3, repairMax: 2e4 },
  { id: "shoes-sole", itemId: "dress_shoes", name: "\uBC11\uCC3D \uB5A8\uC5B4\uC9D0\xB7\uAD6C\uBA4D", symptoms: ["\uBC11\uCC3D \uBC8C\uC5B4\uC9D0", "\uBC11\uCC3D \uAD6C\uBA4D", "\uBB3C \uC0D8"], check: "\uBC11\uCC3D\uC774 \uB5A8\uC5B4\uC9C4 \uAC74\uC9C0, \uAD6C\uBA4D\uC774 \uB09C \uAC74\uC9C0 \uD655\uC778", diy: "pro", repairMin: 2e4, repairMax: 6e4 },
  { id: "shoes-scuff", itemId: "dress_shoes", name: "\uAC00\uC8FD \uAE01\uD798\xB7\uC0C9 \uBE60\uC9D0", symptoms: ["\uAE01\uD798", "\uC0C9 \uBC14\uB7A8", "\uAC00\uC8FD \uAC08\uB77C\uC9D0"], check: "\uAE01\uD78C \uACF3\uC774 \uAC89\uB9CC \uC0C1\uD588\uB294\uC9C0, \uAC00\uC8FD\uC774 \uAC08\uB77C\uC84C\uB294\uC9C0 \uD655\uC778", diy: "easy", repairMin: 0, repairMax: 2e4, supplies: ["\uAD6C\uB450\uC57D", "\uAC00\uC8FD \uD06C\uB9BC"] },
  // 가방
  { id: "bag-strap", itemId: "bag", name: "\uB048\xB7\uC190\uC7A1\uC774 \uB04A\uC5B4\uC9D0", symptoms: ["\uB048 \uB04A\uC5B4\uC9D0", "\uC190\uC7A1\uC774 \uB72F\uC5B4\uC9D0"], check: "\uB048 \uC790\uCCB4\uAC00 \uB04A\uACBC\uB294\uC9C0, \uBC15\uC74C\uC9C8\uB9CC \uD480\uB838\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 1e4, repairMax: 3e4, supplies: ["\uAC00\uC8FD \uC218\uC120 \uBC14\uB298 \uC2E4 \uC138\uD2B8", "\uAC00\uBC29 \uB048 \uAD50\uCCB4\uC6A9"] },
  { id: "bag-zipper", itemId: "bag", name: "\uC9C0\uD37C \uACE0\uC7A5", symptoms: ["\uC9C0\uD37C \uC548 \uB2EB\uD798", "\uC9C0\uD37C \uBC8C\uC5B4\uC9D0"], check: "\uC2AC\uB77C\uC774\uB354\uB9CC \uD5D0\uAC70\uC6B4\uC9C0, \uC774\uBE68\uC774 \uBE60\uC84C\uB294\uC9C0 \uD655\uC778", diy: "normal", repairMin: 8e3, repairMax: 25e3, supplies: ["\uC9C0\uD37C \uC2AC\uB77C\uC774\uB354 \uAD50\uCCB4 \uD0A4\uD2B8", "\uB871\uB178\uC988 \uD39C\uCE58"] }
];
var itemById = (id) => ITEMS.find((i) => i.id === id);
var faultById = (id) => FAULTS.find((f) => f.id === id);
var faultsForItem = (itemId) => FAULTS.filter((f) => f.itemId === itemId);

// ../../../app/src/data/repair-links.ts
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
var BRANDS = [
  ...["samsung", "lg", "cuckoo", "dyson", "cuchen", "skmagic"].map((id) => ({ id, name: MAKER_BY_ID.get(id).name })),
  { id: "other", name: "\uB2E4\uB978 \uD68C\uC0AC\xB7\uBAA8\uB984" }
];
function fallbackRoute(category, diy, hasSafety) {
  if (diy === "easy" && !hasSafety) return "diy";
  if (category === "clothing") return "local_shop";
  return "service_center";
}

// ../../../app/src/lib/contacts.ts
function cleanTel(t) {
  const s = (t ?? "").replace(/[\s.()]/g, "").replace(/–|—/g, "-");
  if (/^1[5-9]\d{2}-?\d{4}$/.test(s) || /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(s) || /^080-?\d{3}-?\d{4}$/.test(s)) return s;
  return null;
}
function cleanKc(t) {
  const s = (t ?? "").trim();
  return /^[A-Za-z0-9][A-Za-z0-9-]{4,29}$/.test(s) ? s : null;
}

// ../../../app/src/lib/demo.ts
function askRoute(category) {
  return category === "clothing" ? "local_shop" : "service_center";
}
export {
  ITEMS,
  askRoute,
  cleanKc,
  cleanTel,
  fallbackRoute,
  faultById,
  faultsForItem,
  itemById
};
