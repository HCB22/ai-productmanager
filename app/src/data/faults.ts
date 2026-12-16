// 고장 유형 DB (MVP 시드 데이터)
// ⚠️ 수리비·새 제품 가격은 팀 검수 전 "예시 범위"입니다. Day 5에 출처를 조사해 교체하세요.
// AI는 이 목록 안에서만 원인을 고릅니다 (DB에 없는 원인·가격을 지어내지 않음).

export type Category = "appliance" | "clothing";
export type DiyLevel = "easy" | "normal" | "pro";

export interface Item {
  id: string;
  category: Category;
  name: string;
  newPriceMin: number;
  newPriceMax: number;
}

export interface FaultType {
  id: string;
  itemId: string;
  name: string;
  symptoms: string[];
  check: string; // 사용자가 직접 확인해 볼 방법
  diy: DiyLevel;
  repairMin: number;
  repairMax: number;
  safety?: string;
  supplies?: string[]; // 직접 고칠 때 필요한 제품·도구 (쇼핑 검색어로도 사용)
}

export const COST_SOURCE = "팀 조사 예시값 (검수 전)";
export const COST_DATE = "2026-12-16";

export const ITEMS: Item[] = [
  { id: "earbuds", category: "appliance", name: "무선 이어폰", newPriceMin: 50000, newPriceMax: 250000 },
  { id: "kettle", category: "appliance", name: "전기포트", newPriceMin: 20000, newPriceMax: 60000 },
  { id: "microwave", category: "appliance", name: "전자레인지", newPriceMin: 90000, newPriceMax: 250000 },
  { id: "hairdryer", category: "appliance", name: "드라이기", newPriceMin: 20000, newPriceMax: 150000 },
  { id: "vacuum", category: "appliance", name: "무선 청소기", newPriceMin: 150000, newPriceMax: 700000 },
  { id: "padding", category: "clothing", name: "패딩·점퍼", newPriceMin: 80000, newPriceMax: 400000 },
  { id: "jeans", category: "clothing", name: "청바지·바지", newPriceMin: 30000, newPriceMax: 150000 },
  { id: "shirt", category: "clothing", name: "셔츠·니트", newPriceMin: 20000, newPriceMax: 120000 },
  { id: "sneakers", category: "clothing", name: "운동화", newPriceMin: 60000, newPriceMax: 250000 },
  { id: "bag", category: "clothing", name: "가방", newPriceMin: 40000, newPriceMax: 300000 },
];

const ELEC = "전기 제품 내부 분해는 감전·화재 위험이 있어요. 전문가에게 맡기세요.";

export const FAULTS: FaultType[] = [
  // 무선 이어폰
  { id: "earbuds-one-side", itemId: "earbuds", name: "한쪽 유닛 배터리·스피커 고장", symptoms: ["한쪽만 안 들림", "한쪽 소리 작음"], check: "케이스에 넣고 초기화(페어링 재설정)해도 같은지 확인", diy: "pro", repairMin: 30000, repairMax: 90000 },
  { id: "earbuds-mesh", itemId: "earbuds", name: "스피커망 이물질 막힘", symptoms: ["소리 작음", "먹먹함"], check: "스피커망에 귀지·먼지가 보이는지 확인", diy: "easy", repairMin: 0, repairMax: 10000, supplies: ["이어폰 청소 키트", "부드러운 솔", "알코올 솜"] },
  { id: "earbuds-case", itemId: "earbuds", name: "충전 케이스 접점 불량", symptoms: ["충전 안 됨", "케이스 불 안 들어옴"], check: "케이스 안쪽 금속 접점을 마른 면봉으로 닦아 보기", diy: "easy", repairMin: 0, repairMax: 60000, supplies: ["면봉", "무수 알코올"] },
  // 전기포트
  { id: "kettle-switch", itemId: "kettle", name: "전원 스위치 고장", symptoms: ["스위치 안 눌림", "전원 안 켜짐"], check: "다른 콘센트에 꽂아도 같은지 확인", diy: "pro", repairMin: 10000, repairMax: 25000, safety: ELEC },
  { id: "kettle-scale", itemId: "kettle", name: "물때(석회) 쌓임", symptoms: ["소음", "늦게 끓음", "하얀 가루"], check: "내부 바닥에 하얀 물때가 있는지 확인 (구연산 세척)", diy: "easy", repairMin: 0, repairMax: 3000, supplies: ["구연산"] },
  { id: "kettle-leak", itemId: "kettle", name: "바닥 누수", symptoms: ["물 샘", "바닥 젖음"], check: "물을 넣고 휴지 위에 올려 어디서 새는지 확인", diy: "pro", repairMin: 15000, repairMax: 30000, safety: ELEC },
  // 전자레인지
  { id: "microwave-magnetron", itemId: "microwave", name: "마그네트론 고장", symptoms: ["안 데워짐", "돌아가는데 안 뜨거움"], check: "물 한 컵을 1분 돌려 온도가 오르는지 확인", diy: "pro", repairMin: 60000, repairMax: 120000, safety: "전자레인지 내부에는 전원을 꺼도 고전압이 남아 있어요. 절대 분해하지 마세요." },
  { id: "microwave-turntable", itemId: "microwave", name: "회전 접시 모터·롤러 고장", symptoms: ["접시 안 돎", "덜컹거림"], check: "접시와 롤러를 빼서 다시 끼워 보기", diy: "easy", repairMin: 0, repairMax: 30000, supplies: ["전자레인지 회전 롤러 링", "전자레인지 회전 접시"] },
  { id: "microwave-door", itemId: "microwave", name: "문 스위치(도어 래치) 고장", symptoms: ["작동 안 함", "문 닫아도 시작 안 됨"], check: "문을 세게 닫았을 때만 작동하는지 확인", diy: "pro", repairMin: 30000, repairMax: 60000, safety: ELEC },
  // 드라이기
  { id: "hairdryer-cord", itemId: "hairdryer", name: "전선 단선", symptoms: ["가끔 꺼짐", "선 움직이면 켜짐"], check: "선을 구부릴 때 꺼지는지 확인 (확인 후 바로 사용 중지)", diy: "pro", repairMin: 15000, repairMax: 30000, safety: ELEC },
  { id: "hairdryer-filter", itemId: "hairdryer", name: "흡입구 필터 먼지 막힘", symptoms: ["뜨거운 냄새", "바람 약함", "자동 꺼짐"], check: "뒤쪽 흡입구에 먼지가 쌓였는지 확인", diy: "easy", repairMin: 0, repairMax: 0, supplies: ["부드러운 솔"] },
  { id: "hairdryer-heater", itemId: "hairdryer", name: "히터 열선 고장", symptoms: ["찬바람만 나옴"], check: "온도 버튼을 바꿔도 찬바람인지 확인", diy: "pro", repairMin: 20000, repairMax: 40000, safety: ELEC },
  // 무선 청소기
  { id: "vacuum-battery", itemId: "vacuum", name: "배터리 수명 저하", symptoms: ["금방 꺼짐", "사용 시간 짧음"], check: "완충 후 사용 시간이 처음보다 절반 이하인지 확인", diy: "easy", repairMin: 50000, repairMax: 150000, supplies: ["무선청소기 호환 배터리"] },
  { id: "vacuum-brush", itemId: "vacuum", name: "브러시 머리카락 엉킴", symptoms: ["브러시 안 돎", "흡입 약함"], check: "헤드를 분리해 브러시에 머리카락이 감겼는지 확인", diy: "easy", repairMin: 0, repairMax: 40000, supplies: ["가위", "청소기 브러시 교체용"] },
  { id: "vacuum-filter", itemId: "vacuum", name: "필터 막힘", symptoms: ["흡입 약함", "소음 큼", "이상한 소리"], check: "먼지통 필터를 빼서 물세척 후 완전히 말리기", diy: "easy", repairMin: 0, repairMax: 25000, supplies: ["무선청소기 필터 교체용"] },
  // 패딩
  { id: "padding-zipper-slider", itemId: "padding", name: "지퍼 슬라이더(고리) 벌어짐", symptoms: ["지퍼 올려도 벌어짐"], check: "슬라이더 양옆을 펜치로 살짝 조여 보기", diy: "easy", repairMin: 5000, repairMax: 10000, supplies: ["롱노즈 펜치", "지퍼 슬라이더 교체 키트"] },
  { id: "padding-zipper-full", itemId: "padding", name: "지퍼 전체 교체 필요", symptoms: ["이가 빠짐", "지퍼 끊어짐"], check: "지퍼 이빨이 빠지거나 부러졌는지 확인", diy: "pro", repairMin: 15000, repairMax: 35000 },
  { id: "padding-tear", itemId: "padding", name: "겉감 찢어짐·털 빠짐", symptoms: ["구멍", "털 빠짐"], check: "찢어진 길이가 3cm 이하면 수선 패치로 가능", diy: "easy", repairMin: 3000, repairMax: 20000, supplies: ["패딩 수선 패치", "다리미 접착 패치"] },
  // 청바지
  { id: "jeans-knee", itemId: "jeans", name: "무릎·허벅지 구멍", symptoms: ["구멍", "해짐"], check: "구멍 주변 원단이 얇아졌는지 확인", diy: "normal", repairMin: 8000, repairMax: 20000, supplies: ["청바지 수선 패치", "다리미 접착 패치"] },
  { id: "jeans-hem", itemId: "jeans", name: "밑단 해짐·기장 수선", symptoms: ["밑단 뜯어짐", "길이"], check: "밑단 실밥이 풀렸는지 확인", diy: "normal", repairMin: 5000, repairMax: 10000, supplies: ["바느질 세트", "청바지 실"] },
  { id: "jeans-button", itemId: "jeans", name: "단추·리벳 빠짐", symptoms: ["단추 떨어짐"], check: "떨어진 단추가 있는지 확인", diy: "normal", repairMin: 3000, repairMax: 7000, supplies: ["청바지 단추 교체 키트", "망치"] },
  // 셔츠·니트
  { id: "shirt-button", itemId: "shirt", name: "단추 떨어짐", symptoms: ["단추 없음"], check: "여분 단추가 안쪽 라벨에 달려 있는지 확인", diy: "easy", repairMin: 1000, repairMax: 3000, supplies: ["바느질 세트", "셔츠 단추"] },
  { id: "shirt-seam", itemId: "shirt", name: "솔기(박음질) 뜯어짐", symptoms: ["옆선 터짐", "겨드랑이 구멍"], check: "원단은 멀쩡하고 실만 풀렸는지 확인", diy: "easy", repairMin: 3000, repairMax: 8000, supplies: ["바느질 세트"] },
  { id: "shirt-pilling", itemId: "shirt", name: "보풀", symptoms: ["보풀", "털뭉침"], check: "보풀 제거기로 한 부분만 시험해 보기", diy: "easy", repairMin: 0, repairMax: 5000, supplies: ["보풀 제거기"] },
  // 운동화
  { id: "sneakers-sole", itemId: "sneakers", name: "밑창 떨어짐", symptoms: ["밑창 벌어짐", "입 벌림"], check: "밑창이 앞코만 떨어졌는지 전체인지 확인", diy: "normal", repairMin: 10000, repairMax: 30000, supplies: ["신발 전용 접착제", "집게"] },
  { id: "sneakers-heel", itemId: "sneakers", name: "뒤꿈치 안감 해짐", symptoms: ["뒤꿈치 구멍", "안감 찢어짐"], check: "안쪽 뒤꿈치 천이 찢어졌는지 확인", diy: "pro", repairMin: 10000, repairMax: 25000 },
  { id: "sneakers-wear", itemId: "sneakers", name: "밑창 마모", symptoms: ["밑창 닳음", "미끄러움"], check: "밑창 무늬가 거의 없어졌는지 확인", diy: "pro", repairMin: 30000, repairMax: 60000 },
  // 가방
  { id: "bag-strap", itemId: "bag", name: "끈·손잡이 끊어짐", symptoms: ["끈 끊어짐", "손잡이 뜯어짐"], check: "끈 자체가 끊겼는지, 박음질만 풀렸는지 확인", diy: "normal", repairMin: 10000, repairMax: 30000, supplies: ["가죽 수선 바늘 실 세트", "가방 끈 교체용"] },
  { id: "bag-zipper", itemId: "bag", name: "지퍼 고장", symptoms: ["지퍼 안 닫힘", "지퍼 벌어짐"], check: "슬라이더만 헐거운지, 이빨이 빠졌는지 확인", diy: "normal", repairMin: 8000, repairMax: 25000, supplies: ["지퍼 슬라이더 교체 키트", "롱노즈 펜치"] },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
export const faultById = (id: string) => FAULTS.find((f) => f.id === id);
export const faultsForItem = (itemId: string) => FAULTS.filter((f) => f.itemId === itemId);
