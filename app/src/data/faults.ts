// 고장 유형 DB (MVP 시드 데이터)
// ⚠️ 수리비·새 제품 가격은 "예시 범위"입니다. 근거를 찾은 수리비에는 costSource(출처)를 적고, 없으면 COST_SOURCE(어림한 값)로 보여 줘요.
// 휴대폰·이어폰의 기종별 수리비는 models.ts에 있어요.
// AI는 이 목록 안에서만 원인을 고릅니다 (DB에 없는 원인·가격을 지어내지 않음).

import { GROUPS, defaultGroup, groupById, groupCost, type ModelHit } from "./models.ts";
import type { Brand } from "./repair-links.ts";

export type Category = "appliance" | "clothing";
export type DiyLevel = "easy" | "normal" | "pro";

export interface Item {
  id: string;
  category: Category;
  name: string;
  newPriceMin: number;
  newPriceMax: number;
}

// LG전자 공식몰 부품값. 2026-12-30에 확인. 자동으로 바뀌지 않으니 값이 바뀌면 직접 고쳐요.
// price 정상가, member 로그인한 회원가, from 모델에 따라 더 비싼 부품도 있음, use 문장에 쓸 말
export interface Part { name: string; price: number; member: number; from?: boolean; url: string; use: { when: string; at: string } }
const SWAP = { when: "직접 갈면", at: "직접 갈 때" };
const lgPart = (code: string) => `https://www.lge.co.kr/care-accessories/front-load-washer/${code}`;

// 고장 원인 (값 없음). 값까지 아는 고장은 아래 FaultType
export interface FaultCause {
  id: string;
  itemId: string;
  name: string;
  symptoms: string[];
  check: string; // 사용자가 직접 확인해 볼 방법
  diy: DiyLevel;
  safety?: string;
  supplies?: string[]; // 직접 고칠 때 필요한 제품·도구 (쇼핑 검색어로도 사용)
  part?: Part; // 직접 고칠 때 쓰는 LG전자 공식몰 부품 (드럼 세탁기용)
  refCost?: { min: number; max: number }; // 세탁기·냉장고: 공식 가격이 아닌 참고 범위 (REF_SOURCE). 고치기/바꾸기 결론에는 쓰지 않음
}

export interface FaultType extends FaultCause {
  repairMin: number; // 쉬운 고장(easy)은 직접 할 때 드는 값, 나머지는 맡길 때 드는 값
  repairMax: number;
  costSource?: string; // 값의 근거. 없으면 어림한 값
  more?: { label: string; min: number; max: number }; // 직접 해서 안 될 때 드는 값 (맡기거나 부품을 바꿀 때)
}
export interface Cost {
  min: number;
  max: number;
  source?: string;
  more?: { label: string; min: number; max: number };
  note?: string; // 같은 기종에서 값이 갈리는 이유
  basis?: string; // 어떤 기종 기준인지
  groups?: { name: string; min: number; max: number }[]; // 기종을 모를 때 함께 보여 줄 비슷한 기종 묶음별 값
}

export const COST_SOURCE = "어림한 값 (공식 가격이 아니에요)";
export const COST_DATE = "2026-12-29";

export const ITEMS: Item[] = [
  { id: "earbuds", category: "appliance", name: "무선 이어폰", newPriceMin: 50000, newPriceMax: 250000 },
  { id: "kettle", category: "appliance", name: "전기포트", newPriceMin: 20000, newPriceMax: 60000 },
  { id: "microwave", category: "appliance", name: "전자레인지", newPriceMin: 90000, newPriceMax: 250000 },
  { id: "hairdryer", category: "appliance", name: "드라이기", newPriceMin: 20000, newPriceMax: 150000 },
  { id: "vacuum", category: "appliance", name: "무선 청소기", newPriceMin: 150000, newPriceMax: 700000 },
  { id: "smartphone", category: "appliance", name: "휴대폰", newPriceMin: 319000, newPriceMax: 1500000 },
  { id: "rice_cooker", category: "appliance", name: "전기밥솥", newPriceMin: 60000, newPriceMax: 400000 },
  { id: "fan", category: "appliance", name: "선풍기", newPriceMin: 30000, newPriceMax: 150000 },
  { id: "airfryer", category: "appliance", name: "에어프라이어", newPriceMin: 40000, newPriceMax: 250000 },
  { id: "heating_pad", category: "appliance", name: "전기장판·전기요", newPriceMin: 30000, newPriceMax: 200000 },
  { id: "humidifier", category: "appliance", name: "가습기", newPriceMin: 30000, newPriceMax: 200000 },
  { id: "padding", category: "clothing", name: "패딩·점퍼", newPriceMin: 80000, newPriceMax: 400000 },
  { id: "jeans", category: "clothing", name: "청바지·바지", newPriceMin: 30000, newPriceMax: 150000 },
  { id: "shirt", category: "clothing", name: "셔츠·니트", newPriceMin: 20000, newPriceMax: 120000 },
  { id: "sneakers", category: "clothing", name: "운동화", newPriceMin: 60000, newPriceMax: 250000 },
  { id: "dress_shoes", category: "clothing", name: "구두", newPriceMin: 80000, newPriceMax: 400000 },
  { id: "bag", category: "clothing", name: "가방", newPriceMin: 40000, newPriceMax: 300000 },
];

// 값의 근거 (2026-12-28·29 확인)
const SOOMGO = "숨고 가전 수리 견적 평균 6만원 (4만~10만원) 기준";
const WASH = "세탁특공대·금강제화 등 수선 가격표 기준";
const SHOES = "세탁특공대·금강제화 신발 수선 가격표 기준";
const CUCHEN = "전기밥솥 수리비를 정리한 글 기준 (공식 가격 아님)";
const ELEC = "전기 제품 내부 분해는 감전·화재 위험이 있어요. 전문가에게 맡기세요.";

export const FAULTS: FaultType[] = [
  // 무선 이어폰
  { id: "earbuds-one-side", itemId: "earbuds", name: "한쪽 유닛 배터리·스피커 고장", symptoms: ["한쪽만 안 들림", "한쪽 소리 작음"], check: "케이스에 넣고 초기화(페어링 재설정)해도 같은지 확인", diy: "pro", repairMin: 47000, repairMax: 129000, costSource: "갤럭시 버즈 수리비를 정리한 글 기준 (공식 확인 전)" },
  { id: "earbuds-mesh", itemId: "earbuds", name: "스피커망 이물질 막힘", symptoms: ["소리 작음", "먹먹함"], check: "스피커망에 귀지·먼지가 보이는지 확인", diy: "easy", repairMin: 0, repairMax: 10000, supplies: ["이어폰 청소 키트", "부드러운 솔", "알코올 솜"] },
  { id: "earbuds-case", itemId: "earbuds", name: "충전 케이스 접점 불량", symptoms: ["충전 안 됨", "케이스 불 안 들어옴"], check: "케이스 안쪽 금속 접점을 마른 면봉으로 닦아 보기", diy: "easy", repairMin: 0, repairMax: 5000, costSource: "갤럭시 버즈 수리비를 정리한 글 기준 (공식 확인 전)", more: { label: "그래도 안 돼서 케이스를 바꾸면", min: 73000, max: 73000 }, supplies: ["면봉", "무수 알코올"] },
  // 전기포트
  { id: "kettle-switch", itemId: "kettle", name: "전원 스위치 고장", symptoms: ["스위치 안 눌림", "전원 안 켜짐"], check: "다른 콘센트에 꽂아도 같은지 확인", diy: "pro", repairMin: 30000, repairMax: 50000, safety: ELEC },
  { id: "kettle-scale", itemId: "kettle", name: "물때(석회) 쌓임", symptoms: ["소음", "늦게 끓음", "하얀 가루"], check: "내부 바닥에 하얀 물때가 있는지 확인 (구연산 세척)", diy: "easy", repairMin: 0, repairMax: 3000, supplies: ["구연산"] },
  { id: "kettle-leak", itemId: "kettle", name: "바닥 누수", symptoms: ["물 샘", "바닥 젖음"], check: "물을 넣고 휴지 위에 올려 어디서 새는지 확인", diy: "pro", repairMin: 30000, repairMax: 50000, safety: ELEC },
  // 전자레인지
  { id: "microwave-magnetron", itemId: "microwave", name: "마그네트론 고장", symptoms: ["안 데워짐", "돌아가는데 안 뜨거움"], check: "물 한 컵을 1분 돌려 온도가 오르는지 확인", diy: "pro", repairMin: 80000, repairMax: 150000, costSource: "수리 후기(10만원대)와 숨고 견적 기준", safety: "전자레인지 내부에는 전원을 꺼도 고전압이 남아 있어요. 절대 분해하지 마세요." },
  { id: "microwave-turntable", itemId: "microwave", name: "회전 접시 모터·롤러 고장", symptoms: ["접시 안 돎", "덜컹거림"], check: "접시와 롤러를 빼서 다시 끼워 보기", diy: "easy", repairMin: 0, repairMax: 20000, costSource: SOOMGO, more: { label: "맡겨서 모터를 바꾸면", min: 40000, max: 80000 }, supplies: ["전자레인지 회전 롤러 링", "전자레인지 회전 접시"] },
  { id: "microwave-door", itemId: "microwave", name: "문 스위치(도어 래치) 고장", symptoms: ["작동 안 함", "문 닫아도 시작 안 됨"], check: "문을 세게 닫았을 때만 작동하는지 확인", diy: "pro", repairMin: 50000, repairMax: 110000, costSource: "전자레인지 문 교체 안내(8만원)와 숨고 견적 기준", safety: ELEC },
  // 드라이기
  { id: "hairdryer-cord", itemId: "hairdryer", name: "전선 단선", symptoms: ["가끔 꺼짐", "선 움직이면 켜짐"], check: "선을 구부릴 때 꺼지는지 확인 (확인 후 바로 사용 중지)", diy: "pro", repairMin: 20000, repairMax: 50000, costSource: "드라이기 전선 수리 사례 (1만~5만원) 기준", safety: ELEC },
  { id: "hairdryer-filter", itemId: "hairdryer", name: "흡입구 필터 먼지 막힘", symptoms: ["뜨거운 냄새", "바람 약함", "자동 꺼짐"], check: "뒤쪽 흡입구에 먼지가 쌓였는지 확인", diy: "easy", repairMin: 0, repairMax: 0, supplies: ["부드러운 솔"] },
  { id: "hairdryer-heater", itemId: "hairdryer", name: "히터 열선 고장", symptoms: ["찬바람만 나옴"], check: "온도 버튼을 바꿔도 찬바람인지 확인", diy: "pro", repairMin: 30000, repairMax: 100000, costSource: "드라이기 회사 교체 안내(8만~9.9만원) 기준", safety: ELEC },
  // 무선 청소기
  { id: "vacuum-battery", itemId: "vacuum", name: "배터리 수명 저하", symptoms: ["금방 꺼짐", "사용 시간 짧음"], check: "완충 후 사용 시간이 처음보다 절반 이하인지 확인", diy: "easy", repairMin: 129000, repairMax: 160000, costSource: "LG·삼성·다이슨 배터리 판매가 (2026-11-26 기준)", supplies: ["무선청소기 호환 배터리"] },
  { id: "vacuum-brush", itemId: "vacuum", name: "브러시 머리카락 엉킴", symptoms: ["브러시 안 돎", "흡입 약함"], check: "헤드를 분리해 브러시에 머리카락이 감겼는지 확인", diy: "easy", repairMin: 0, repairMax: 0, costSource: "삼성·LG 공식 부품 판매가 (2026-12-23 확인)", more: { label: "흡입구를 통째로 바꾸면", min: 30000, max: 152000 }, supplies: ["가위", "청소기 브러시 교체용"] },
  { id: "vacuum-filter", itemId: "vacuum", name: "필터 막힘", symptoms: ["흡입 약함", "소음 큼", "이상한 소리"], check: "먼지통 필터를 빼서 물세척 후 완전히 말리기", diy: "easy", repairMin: 0, repairMax: 0, costSource: "LG전자 공식 필터 판매가 (2026-12-23 확인)", more: { label: "LG전자 새 필터를 사면", min: 33300, max: 33300 }, supplies: ["무선청소기 필터 교체용"] },
  // 휴대폰
  { id: "phone-screen", itemId: "smartphone", name: "화면(액정) 깨짐", symptoms: ["화면 깨짐", "금 감", "터치 안 됨"], check: "화면에 금이 갔거나 터치가 안 되는 곳이 있는지 확인", diy: "pro", repairMin: 198000, repairMax: 397000 },
  { id: "phone-battery", itemId: "smartphone", name: "배터리 수명 저하", symptoms: ["금방 꺼짐", "배터리 빨리 닳음", "뜨거워짐"], check: "설정의 배터리 메뉴에서 배터리 상태(성능)가 80% 아래인지 확인", diy: "pro", repairMin: 68500, repairMax: 95500, safety: "배터리가 부풀었으면 바로 쓰지 말고 서비스센터에 가져가세요. 누르거나 뜯지 마세요." },
  { id: "phone-port", itemId: "smartphone", name: "충전 단자 먼지 막힘", symptoms: ["충전 안 됨", "선 흔들면 충전됨"], check: "충전 구멍 안에 먼지가 있는지 불빛으로 비춰 보기 (핀·쇠붙이로 쑤시지 마세요)", diy: "easy", repairMin: 0, repairMax: 5000, costSource: "휴대폰 충전 단자 수리비를 정리한 글 기준 (공식 확인 전)", more: { label: "맡겨서 충전 단자를 바꾸면", min: 50000, max: 90000 }, supplies: ["휴대폰 충전단자 청소 솔"] },
  // 전기밥솥
  { id: "rice-gasket", itemId: "rice_cooker", name: "뚜껑 고무패킹 낡음", symptoms: ["김 샘", "뚜껑에서 김 나옴", "밥 설익음"], check: "뚜껑 안쪽 고무패킹이 딱딱하거나 찢어졌는지 확인", diy: "easy", repairMin: 5000, repairMax: 20000, supplies: ["밥솥 고무패킹"] },
  { id: "rice-pot", itemId: "rice_cooker", name: "내솥 코팅 벗겨짐", symptoms: ["밥 눌어붙음", "코팅 벗겨짐"], check: "내솥 바닥에 코팅이 벗겨진 곳이 있는지 확인", diy: "easy", repairMin: 30000, repairMax: 115000, costSource: "가장 비싼 값은 쿠쿠 공식 내솥 판매가 (2026-12-23 확인)", supplies: ["밥솥 내솥"] },
  { id: "rice-heater", itemId: "rice_cooker", name: "가열 부품·센서 고장", symptoms: ["밥 안 됨", "전원 안 켜짐", "에러 표시"], check: "화면에 에러 번호가 뜨면 적어 두기 (서비스센터에 알려 주세요)", diy: "pro", repairMin: 50000, repairMax: 200000, costSource: CUCHEN, safety: ELEC },
  // 선풍기
  { id: "fan-motor", itemId: "fan", name: "모터 축 뻑뻑함·모터 고장", symptoms: ["날개 느림", "안 돌아감", "탄 냄새"], check: "전원을 뽑고 날개를 손으로 돌려 뻑뻑한지 확인 (탄 냄새가 나면 바로 사용 중지)", diy: "pro", repairMin: 30000, repairMax: 60000, safety: ELEC },
  { id: "fan-swing", itemId: "fan", name: "회전(좌우) 안 됨", symptoms: ["회전 안 됨", "고개 안 돌아감"], check: "회전 버튼이나 머리 위 회전 손잡이가 눌려 있는지 확인", diy: "normal", repairMin: 30000, repairMax: 50000 },
  { id: "fan-blade", itemId: "fan", name: "날개 흔들림·금 감", symptoms: ["소음", "덜덜거림", "흔들림"], check: "날개 고정 캡을 끝까지 조였는지, 날개에 금이 갔는지 확인", diy: "easy", repairMin: 5000, repairMax: 15000, costSource: "삼성 공식 선풍기 날개 판매가(9,000원) 기준", supplies: ["선풍기 날개"] },
  // 에어프라이어
  { id: "airfryer-basket", itemId: "airfryer", name: "바스켓 코팅 벗겨짐", symptoms: ["코팅 벗겨짐", "음식 눌어붙음"], check: "바스켓 바닥 코팅이 벗겨져 쇠가 보이는지 확인", diy: "easy", repairMin: 20000, repairMax: 60000, supplies: ["에어프라이어 바스켓"] },
  { id: "airfryer-heater", itemId: "airfryer", name: "열선 고장", symptoms: ["안 뜨거움", "안 익음"], check: "5분 예열한 뒤에도 안쪽이 따뜻해지지 않는지 확인", diy: "pro", repairMin: 40000, repairMax: 100000, costSource: SOOMGO, safety: ELEC },
  { id: "airfryer-power", itemId: "airfryer", name: "전원·타이머 고장", symptoms: ["전원 안 켜짐", "타이머 안 돌아감"], check: "바스켓을 끝까지 밀어 넣었는지 확인 (덜 들어가면 안 켜져요)", diy: "pro", repairMin: 30000, repairMax: 60000, safety: ELEC },
  // 전기장판·전기요
  { id: "heat-controller", itemId: "heating_pad", name: "온도조절기 고장", symptoms: ["전원 안 켜짐", "온도 조절 안 됨", "불 안 들어옴"], check: "조절기를 장판 연결 부분에 끝까지 꽂았는지 확인", diy: "normal", repairMin: 20000, repairMax: 50000, safety: "같은 회사·같은 모델의 정품 조절기만 쓰세요. 맞지 않는 조절기는 불이 날 수 있어요.", supplies: ["전기장판 온도조절기"] },
  { id: "heat-wire", itemId: "heating_pad", name: "열선 끊어짐", symptoms: ["한쪽만 따뜻함", "일부 차가움", "탄 냄새"], check: "탄 자국이나 냄새가 있는지 눈으로만 확인하고, 있으면 바로 코드를 뽑기", diy: "pro", repairMin: 40000, repairMax: 100000, safety: "열선이 끊어진 장판은 불이 날 수 있어요. 직접 고치지 말고 바로 사용을 멈추세요." },
  { id: "heat-cover", itemId: "heating_pad", name: "커버 찢어짐·얼룩", symptoms: ["커버 찢어짐", "얼룩"], check: "겉 커버만 상했는지, 안쪽 열선이 보이는지 확인 (열선이 보이면 사용 중지)", diy: "easy", repairMin: 10000, repairMax: 40000, supplies: ["전기장판 커버"] },
  // 가습기
  { id: "humid-scale", itemId: "humidifier", name: "물때·물곰팡이", symptoms: ["분무 약함", "냄새", "하얀 가루"], check: "물통과 진동판에 하얀 물때나 물곰팡이가 있는지 확인 (구연산 세척)", diy: "easy", repairMin: 0, repairMax: 5000, supplies: ["구연산", "가습기 청소 솔"] },
  { id: "humid-transducer", itemId: "humidifier", name: "진동자(초음파판) 고장", symptoms: ["분무 안 됨", "김 안 나옴"], check: "물이 충분한데도 김이 전혀 안 나오는지 확인", diy: "normal", repairMin: 30000, repairMax: 50000, safety: "갈아 끼울 때는 꼭 전원 코드를 뽑고 물을 비운 뒤에 하세요.", supplies: ["가습기 진동자"] },
  { id: "humid-power", itemId: "humidifier", name: "전원·물 감지 센서 고장", symptoms: ["전원 안 켜짐", "불 깜빡임"], check: "물통을 끝까지 끼웠는지, 물이 충분한지 확인", diy: "pro", repairMin: 30000, repairMax: 60000, safety: ELEC },
  // 패딩
  { id: "padding-zipper-slider", itemId: "padding", name: "지퍼 슬라이더(고리) 벌어짐", symptoms: ["지퍼 올려도 벌어짐"], check: "슬라이더 양옆을 펜치로 살짝 조여 보기", diy: "easy", repairMin: 5000, repairMax: 10000, costSource: WASH, supplies: ["롱노즈 펜치", "지퍼 슬라이더 교체 키트"] },
  { id: "padding-zipper-full", itemId: "padding", name: "지퍼 전체 교체 필요", symptoms: ["이가 빠짐", "지퍼 끊어짐"], check: "지퍼 이빨이 빠지거나 부러졌는지 확인", diy: "pro", repairMin: 25000, repairMax: 40000, costSource: WASH },
  { id: "padding-tear", itemId: "padding", name: "겉감 찢어짐·털 빠짐", symptoms: ["구멍", "털 빠짐"], check: "찢어진 길이가 3cm 이하면 수선 패치를 붙여 보기", diy: "easy", repairMin: 3000, repairMax: 10000, costSource: WASH, more: { label: "맡기면", min: 15000, max: 25000 }, supplies: ["패딩 수선 패치", "다리미 접착 패치"] },
  // 청바지
  { id: "jeans-knee", itemId: "jeans", name: "무릎·허벅지 구멍", symptoms: ["구멍", "해짐"], check: "구멍 주변 원단이 얇아졌는지 확인", diy: "normal", repairMin: 15000, repairMax: 25000, costSource: WASH, supplies: ["청바지 수선 패치", "다리미 접착 패치"] },
  { id: "jeans-hem", itemId: "jeans", name: "밑단 해짐·기장 수선", symptoms: ["밑단 뜯어짐", "길이"], check: "밑단 실밥이 풀렸는지 확인", diy: "normal", repairMin: 6000, repairMax: 10000, costSource: WASH, supplies: ["바느질 세트", "청바지 실"] },
  { id: "jeans-button", itemId: "jeans", name: "단추·리벳 빠짐", symptoms: ["단추 떨어짐"], check: "떨어진 단추가 있는지 확인", diy: "normal", repairMin: 3000, repairMax: 7000, supplies: ["청바지 단추 교체 키트", "망치"] },
  // 셔츠·니트
  { id: "shirt-button", itemId: "shirt", name: "단추 떨어짐", symptoms: ["단추 없음"], check: "여분 단추가 안쪽 라벨에 달려 있는지 확인", diy: "easy", repairMin: 1000, repairMax: 5000, costSource: WASH, supplies: ["바느질 세트", "셔츠 단추"] },
  { id: "shirt-seam", itemId: "shirt", name: "솔기(박음질) 뜯어짐", symptoms: ["옆선 터짐", "겨드랑이 구멍"], check: "원단은 멀쩡하고 실만 풀렸는지 확인", diy: "easy", repairMin: 3000, repairMax: 8000, costSource: WASH, supplies: ["바느질 세트"] },
  { id: "shirt-hole", itemId: "shirt", name: "천에 난 구멍·찢어짐", symptoms: ["구멍", "찢어짐", "해짐"], check: "구멍이 2cm보다 작은지, 주변 천이 얇아졌는지 확인", diy: "normal", repairMin: 5000, repairMax: 25000, costSource: "유니클로·세탁특공대 수선 가격표 기준", supplies: ["옷 수선 패치", "바느질 세트"] },
  { id: "shirt-pilling", itemId: "shirt", name: "보풀", symptoms: ["보풀", "털뭉침"], check: "보풀 제거기로 한 부분만 시험해 보기", diy: "easy", repairMin: 0, repairMax: 10000, supplies: ["보풀 제거기"] },
  // 운동화
  { id: "sneakers-sole", itemId: "sneakers", name: "밑창 떨어짐", symptoms: ["밑창 벌어짐", "입 벌림"], check: "밑창이 앞코만 떨어졌는지 전체인지 확인", diy: "normal", repairMin: 15000, repairMax: 29000, costSource: SHOES, supplies: ["신발 전용 접착제", "집게"] },
  { id: "sneakers-heel", itemId: "sneakers", name: "뒤꿈치 안감 해짐", symptoms: ["뒤꿈치 구멍", "안감 찢어짐"], check: "안쪽 뒤꿈치 천이 찢어졌는지 확인", diy: "pro", repairMin: 25000, repairMax: 39000, costSource: SHOES },
  { id: "sneakers-wear", itemId: "sneakers", name: "밑창 마모", symptoms: ["밑창 닳음", "미끄러움"], check: "밑창 무늬가 거의 없어졌는지 확인", diy: "pro", repairMin: 30000, repairMax: 60000, costSource: SHOES },
  // 구두
  { id: "shoes-heel", itemId: "dress_shoes", name: "굽(뒤축) 닳음", symptoms: ["굽 닳음", "뒤축 닳음", "딱딱 소리"], check: "뒤축 고무가 비스듬히 닳았는지 확인", diy: "pro", repairMin: 10000, repairMax: 20000, costSource: SHOES },
  { id: "shoes-sole", itemId: "dress_shoes", name: "밑창 떨어짐·구멍", symptoms: ["밑창 벌어짐", "밑창 구멍", "물 샘"], check: "밑창이 떨어진 건지, 구멍이 난 건지 확인", diy: "pro", repairMin: 25000, repairMax: 80000, costSource: SHOES },
  { id: "shoes-scuff", itemId: "dress_shoes", name: "가죽 긁힘·색 빠짐", symptoms: ["긁힘", "색 바램", "가죽 갈라짐"], check: "긁힌 곳이 겉만 상했는지, 가죽이 갈라졌는지 확인", diy: "easy", repairMin: 0, repairMax: 20000, costSource: SHOES, more: { label: "맡겨서 염색하면", min: 20000, max: 40000 }, supplies: ["구두약", "가죽 크림"] },
  // 가방
  { id: "bag-strap", itemId: "bag", name: "끈·손잡이 끊어짐", symptoms: ["끈 끊어짐", "손잡이 뜯어짐"], check: "끈 자체가 끊겼는지, 박음질만 풀렸는지 확인", diy: "normal", repairMin: 20000, repairMax: 60000, costSource: "금강제화·쌤소나이트 공식 수선비 등 수선 가격표 기준", supplies: ["가죽 수선 바늘 실 세트", "가방 끈 교체용"] },
  { id: "bag-zipper", itemId: "bag", name: "지퍼 고장", symptoms: ["지퍼 안 닫힘", "지퍼 벌어짐"], check: "슬라이더만 헐거운지, 이빨이 빠졌는지 확인", diy: "normal", repairMin: 15000, repairMax: 40000, costSource: "금강제화·쌤소나이트 공식 수선비 등 수선 가격표 기준", supplies: ["지퍼 슬라이더 교체 키트", "롱노즈 펜치"] },
];

// 세탁기·냉장고: 삼성·LG 모두 고장별 수리비를 공개하지 않음("점검 후 안내"). 그래서 수리 업체·후기에서 모은 "참고 범위"(refCost)만 보여 주고
// 고치기/바꾸기 결론은 계산하지 않음 (12-29 희철 결정). 출장비는 따로
export const REF_SOURCE = "수리 업체와 후기에서 모은 참고 범위 (2026-12-29, 공식 가격 아님)";
export const VISIT_FEE = "출장비가 따로 붙을 수 있어요. 삼성·LG 공식 출장비는 2.8만원부터이고, 저녁·휴일과 여름에는 더 비싸요.";
export const UNPRICED_ITEMS: Pick<Item, "id" | "category" | "name">[] = [
  { id: "washer", category: "appliance", name: "세탁기" },
  { id: "fridge", category: "appliance", name: "냉장고" },
];
const HEAVY = "무거워서 혼자 옮기면 다칠 수 있어요. 옮기지 말고 기사를 부르세요.";
export const UNPRICED_FAULTS: FaultCause[] = [
  // 세탁기
  { id: "washer-drain", itemId: "washer", name: "배수 필터·호스 막힘", symptoms: ["물 안 빠짐", "탈수 안 됨"], check: "전원을 끄고, 배수 호스가 꺾였는지, 배수 필터에 찌꺼기가 끼었는지 확인", refCost: { min: 40000, max: 150000 }, diy: "easy", part: { name: "배수펌프 거름망", price: 5400, member: 5100, from: true, url: lgPart("383EER2001A"), use: SWAP } },
  { id: "washer-inlet", itemId: "washer", name: "물 들어오는 길 막힘", symptoms: ["물 안 나옴", "물 안 받아짐"], check: "수도꼭지가 열려 있는지, 물 들어오는 호스가 꺾이거나 얼었는지 확인", refCost: { min: 40000, max: 150000 }, diy: "easy", part: { name: "급수호스 (냉수, 온수)", price: 30800, member: 29200, url: lgPart("aem73533102"), use: SWAP } },
  { id: "washer-balance", itemId: "washer", name: "빨래 쏠림·수평 안 맞음", symptoms: ["심하게 흔들림", "탈수할 때 쿵쿵 소리"], check: "빨래를 고르게 펴고, 세탁기가 기울거나 흔들리지 않는지 확인", diy: "easy", part: { name: "수평 조정 다리", price: 2800, member: 2600, url: lgPart("afc72755404"), use: SWAP } },
  { id: "washer-dirty", itemId: "washer", name: "세탁조 때·곰팡이", symptoms: ["냄새", "빨래에 찌꺼기"], check: "세탁조 청소 세제로 통세척을 한 번 돌려 보기", refCost: { min: 69000, max: 110000 }, diy: "easy", part: { name: "세탁기 관리제 (500ml)", price: 21500, member: 20400, url: lgPart("aaa31352214"), use: { when: "직접 청소하면", at: "직접 청소할 때" } } },
  { id: "washer-leak", itemId: "washer", name: "호스·문 패킹에서 물 샘", symptoms: ["물 샘", "바닥 젖음"], check: "수도꼭지를 잠그고, 어디가 젖었는지 눈으로만 확인", refCost: { min: 40000, max: 150000 }, diy: "pro", safety: "젖은 바닥에서 코드를 만지면 감전될 수 있어요. 물기를 피하고 쓰지 마세요." },
  { id: "washer-door", itemId: "washer", name: "문 잠금장치 고장", symptoms: ["문 안 열림", "문 안 잠김"], check: "문 틈에 옷이 끼었는지, 통에 물이 남아 있는지 확인", refCost: { min: 40000, max: 150000 }, diy: "pro", safety: "억지로 열면 다치거나 물이 쏟아질 수 있어요." },
  { id: "washer-motor", itemId: "washer", name: "모터·벨트 고장", symptoms: ["통 안 돌아감", "윙 소리만 남"], check: "빨래를 줄여도 통이 안 돌아가는지 확인", refCost: { min: 150000, max: 400000 }, diy: "pro", safety: ELEC },
  { id: "washer-power", itemId: "washer", name: "전원·조작부 고장", symptoms: ["전원 안 켜짐", "버튼 안 눌림"], check: "다른 콘센트에 꽂아도 같은지 확인", refCost: { min: 150000, max: 400000 }, diy: "pro", safety: ELEC },
  // 냉장고
  { id: "fridge-cooling", itemId: "fridge", name: "차갑게 하는 장치(컴프레서·냉매) 고장", symptoms: ["안 시원함", "음식 녹음"], check: "온도 설정이 맞는지, 뒤쪽과 옆쪽이 벽에 너무 붙지 않았는지 확인", refCost: { min: 150000, max: 550000 }, diy: "pro", safety: HEAVY },
  { id: "fridge-fan", itemId: "fridge", name: "찬 바람 도는 길 막힘·팬 고장", symptoms: ["냉동은 되는데 냉장 안 됨"], check: "안쪽 찬 바람 나오는 구멍을 음식이 막고 있는지 확인", refCost: { min: 150000, max: 290000 }, diy: "pro", safety: ELEC },
  { id: "fridge-gasket", itemId: "fridge", name: "문 고무패킹 낡음", symptoms: ["문 잘 안 닫힘", "성에 많이 낌"], check: "문 고무패킹이 더럽거나 찢어졌는지, 문에 종이를 끼웠을 때 쉽게 빠지는지 확인", refCost: { min: 30000, max: 150000 }, diy: "normal" },
  { id: "fridge-drain", itemId: "fridge", name: "물 빠지는 구멍 막힘", symptoms: ["안에 물 고임", "바닥에 물 샘"], check: "안쪽 맨 아래에 물이나 얼음이 고였는지 확인", refCost: { min: 30000, max: 100000 }, diy: "pro", safety: "젖은 바닥에서 코드를 만지면 감전될 수 있어요. 바닥 물부터 닦아 주세요." },
  { id: "fridge-noise", itemId: "fridge", name: "수평 안 맞음·벽에 닿아 떨림", symptoms: ["소음", "덜덜거림"], check: "냉장고가 벽이나 옆 물건에 닿았는지, 바닥에서 흔들리는지 확인", diy: "easy" },
  { id: "fridge-power", itemId: "fridge", name: "전원·전선 쪽 고장", symptoms: ["전원 안 켜짐", "안쪽 불 안 들어옴"], check: "다른 콘센트에 꽂아도 같은지 확인", refCost: { min: 50000, max: 350000 }, diy: "pro", safety: ELEC },
];

// "그 외": 목록에 없는 가전. 제품마다 값이 달라 수리비·새 제품 가격을 두지 않음 → 결론(고치기/바꾸기)도 계산하지 않음.
// 값이 필요한 ITEMS·FAULTS와 섞이지 않게 따로 둠. 띄어쓰기를 붙여서 찾아야 하는 증상은 \u00a0(줄바꿈 없는 칸)로 묶음
export const OTHER_ITEM: Pick<Item, "id" | "category" | "name"> = { id: "other_appliance", category: "appliance", name: "그 외 가전" };
export const OTHER_FAULTS: FaultCause[] = [
  { id: "other-burning", itemId: "other_appliance", name: "과열·합선 위험", symptoms: ["탄 냄새", "연기", "불꽃·스파크", "스파크"], check: "바로 전원 코드를 뽑고 다시 켜지 마세요", diy: "pro", safety: "불이 날 수 있어요. 바로 코드를 뽑고, 고칠 때까지 쓰지 마세요." },
  { id: "other-leak", itemId: "other_appliance", name: "물이 새는 부분 고장", symptoms: ["물\u00a0샘", "물이\u00a0새 나옴", "누수"], check: "전원 코드를 뽑고, 어디가 젖었는지 눈으로만 확인", diy: "pro", safety: "젖은 전기 제품은 감전될 수 있어요. 코드를 뽑고 쓰지 마세요." },
  { id: "other-power", itemId: "other_appliance", name: "전원·전선 쪽 고장", symptoms: ["전원 안 켜짐", "작동 안 함", "버튼 안 눌림"], check: "다른 콘센트에 꽂아도 같은지 확인", diy: "pro", safety: ELEC },
  { id: "other-heat", itemId: "other_appliance", name: "데우는 부품(열선) 고장", symptoms: ["안\u00a0데워 줌", "안\u00a0뜨거움", "온도\u00a0이상"], check: "온도 설정이 낮게 되어 있지 않은지 확인", diy: "pro", safety: ELEC },
  { id: "other-battery", itemId: "other_appliance", name: "배터리 수명 저하·충전 불량", symptoms: ["금방 꺼짐", "사용\u00a0시간 짧음", "충전 안 됨"], check: "충전선을 바꿔 완전히 충전한 뒤에도 같은지 확인", diy: "pro", safety: "배터리가 부풀었으면 바로 쓰지 마세요. 누르거나 뜯지 마세요." },
  { id: "other-speaker", itemId: "other_appliance", name: "소리 나는 부품(스피커) 고장", symptoms: ["소리가\u00a0안 나옴"], check: "소리 크기가 0이거나 음소거로 되어 있지 않은지 확인", diy: "pro", safety: ELEC },
  { id: "other-motor", itemId: "other_appliance", name: "모터·움직이는 부품 고장", symptoms: ["이상한\u00a0소리", "소음", "덜덜거림", "안 돌아감"], check: "평평한 곳에 놓였는지, 헐거운 부품이 있는지 눈으로만 확인", diy: "pro", safety: ELEC },
  { id: "other-clog", itemId: "other_appliance", name: "먼지·필터 막힘", symptoms: ["바람 약함", "흡입 약함", "필터 막힘"], check: "전원을 끄고 코드를 뽑은 뒤, 뺄 수 있는 필터의 먼지를 털어 보기", diy: "easy" },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
export const faultById = (id: string) => FAULTS.find((f) => f.id === id);
export const faultsForItem = (itemId: string) => FAULTS.filter((f) => f.itemId === itemId);

// 회사와 기종에 맞는 수리비. 기종을 알면 그 기종 값, 모르면 비슷한 기종 묶음의 범위(basis에 어떤 기종 기준인지)
export function repairCost(f: FaultType, brand: Brand, hit?: ModelHit | null): Cost {
  const base: Cost = { min: f.repairMin, max: f.repairMax, source: f.costSource, more: f.more };
  const m = hit?.model?.costs[f.id];
  const group = groupById(hit?.group) ?? defaultGroup(f.itemId, brand);
  const c = m ?? (group && groupCost(group.id, f.id));
  if (!c || !group) return base;
  const name = m ? hit!.model!.name : group.name;
  const near = hit ? [] : GROUPS.filter((g) => g.itemId === f.itemId && ((brand !== "apple" && brand !== "samsung") || g.brand === brand));
  const groups = hit ? undefined : near.flatMap((g) => {
    const x = groupCost(g.id, f.id);
    return x ? [{ name: f.id === "phone-screen" && /fold|flip/.test(g.id) ? `${g.name} 안쪽 화면` : g.name, min: x.min, max: x.max }] : [];
  });
  const extra = { source: [...new Set([group, ...near].map((g) => g.source))].join(", "), // 함께 보여 주는 묶음의 출처도 모두 적음
    note: m?.note, basis: name, groups };
  // 직접 해 보는 고장은 직접 하는 값을 그대로 두고, 바꿀 때 드는 값만 기종 값으로
  return f.more ? { ...base, ...extra, more: { label: f.more.label, min: c.min, max: c.max } } : { min: c.min, max: c.max, ...extra };
}
// 회사와 기종에 맞는 새 제품 가격표 (lib/price.ts pickPrice에 넣음). 비싼 기종 수리비를 싼 새 제품 값과 비교하지 않게
export function priceTable(item: Item, brand: Brand, hit?: ModelHit | null): { newPriceMin: number; newPriceMax: number } {
  return groupById(hit?.group) ?? (brand === "apple" || brand === "samsung" ? defaultGroup(item.id, brand) : undefined) ?? item;
}

// 값이 없는 물건(세탁기·냉장고·"그 외")까지 포함해 찾기 (값이 필요 없는 곳에서만 사용)
const NO_PRICE_ITEMS = [...UNPRICED_ITEMS, OTHER_ITEM];
const NO_PRICE_FAULTS = [...UNPRICED_FAULTS, ...OTHER_FAULTS];
export const hasNoPrice = (itemId: string) => NO_PRICE_ITEMS.some((i) => i.id === itemId);
export const anyItemById = (id: string) => NO_PRICE_ITEMS.find((i) => i.id === id) ?? itemById(id);
export const anyFaultById = (id: string): FaultCause | undefined => faultById(id) ?? NO_PRICE_FAULTS.find((f) => f.id === id);
export const anyFaultsForItem = (itemId: string): FaultCause[] => (hasNoPrice(itemId) ? NO_PRICE_FAULTS.filter((f) => f.itemId === itemId) : faultsForItem(itemId));
