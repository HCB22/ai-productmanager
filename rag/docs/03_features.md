---
id: GCJ-DOC-03
title: 고칠지도 주요 기능 설명서
source: 판정·추천 규칙(app/src/lib), 고장·수리점 자료(app/src/data), docs/11, docs/14, 처리방침
version: 1.0.1
updated: 2026-12-31
access: public
---
기능마다 하는 일, 조건, 안 되는 것을 적었어요.

## AI 진단
<!-- id: ai-diagnosis | status: 확인됨 | tags: AI, Gemini, OpenRouter, 사진 분석, 원인 | src: docs/11_ai-openrouter.md, supabase/functions/ai-diagnose/index.ts, preview/diagnose/ui.js#aiPayload -->
사진이나 증상 설명을 AI가 보고 고장 원인을 짐작하는 기능이에요. 따로 동의한 사람만 쓰고, 사진 없이 설명만으로도 돼요.
보내는 것은 증상, 물건 종류, 적은 제품 이름, 올린 사진(동영상은 장면과 소리 그림)과 라벨 사진이에요. 닉네임과 위치는 보내지 않고, 글 속의 전화번호와 이메일 모양은 가려요.
AI는 Google Gemini에 먼저 묻고, 막히면 OpenRouter의 무료 모델에 물어요. AI의 답은 고칠지도의 고장 목록에 있는 원인만 받아요. 위험한 고장을 직접 고치라고 하면 서비스센터로 바꿔요.

## 기본 진단 (AI 없이)
<!-- id: basic-diagnosis | status: 확인됨 | tags: 기본 진단, 규칙, 오프라인, 인터넷 없이, 증상만으로 | src: preview/src/demo.ts, app/src/lib/demo.ts, app/src/data/symptom-words.ts, preview/diagnose/ui.js#runDiagnose -->
증상 글자를 정해 둔 고장 목록과 맞춰 원인을 짐작하는 기능이에요. 동의하지 않았거나 AI가 답하지 못할 때 써요.
맞는 고장이 없으면 원인을 지어내지 않고 "어디가 고장 났는지 알아보지 못했어요"라고 알려요. 오류 화면에서 증상만으로 보기를 고르면 인터넷이 끊겨 있어도 쓸 수 있어요.

## 고칠지 바꿀지 결론
<!-- id: verdict | status: 확인됨 | tags: 결론, 판정, 기준, 60%, 30%, 40%, 20%, 고치기, 바꾸기 | src: app/src/lib/verdict.ts#decide -->
결론은 AI가 아니라 정해진 규칙이 계산해요. 수리비의 높은 값을 새 제품 가격의 가운데 값과 비교하고, 위에서부터 처음 맞는 줄로 정해요.
1. 쉬운 고장이고 수리비가 20% 이하이면 직접 고치기
2. 수리비가 60% 이상이면 바꾸기
3. 5년 이상 썼고 수리비가 30% 이상이면 바꾸기
4. 수리비가 40% 이하이면 고치기
5. 나머지는 고민해 보기
위험한 증상이면 쉬운 고장으로 보지 않아요. 세탁기, 냉장고, "그 외" 가전은 결론을 내지 않아요.

## 직접 고치기와 맡기기 추천
<!-- id: recommend | status: 확인됨 | tags: 추천, 직접 고치기, AS, 서비스센터, 수선집, 안전 | src: app/src/lib/recommend.ts, app/src/lib/verdict.ts#routeForVerdict, app/src/lib/checks.ts -->
결론 바로 아래에서 직접 고칠지, 서비스센터나 수선집에 맡길지 한 가지를 까닭과 함께 추천해요. 위험한 증상, 전문가가 고칠 고장, 안전 주의가 있는 고장은 직접 고치라고 하지 않아요. 바꾸기 결론이면 이 추천은 나오지 않아요.
맡기거나 바꾸기 전에는 콘센트, 멀티탭, 충전선처럼 집에서 먼저 볼 수 있는 확인을 알려 줘요. 탄 냄새나 누수가 있으면 다시 꽂아 보라고 하지 않아요.

## 수리비와 새 제품 가격 비교
<!-- id: price-compare | status: 확인됨 | tags: 수리비, 가격 비교, 온라인 판매가, 예시 가격, 기종별 | src: app/src/lib/price.ts, app/src/lib/costs.ts, app/src/data/models.ts, docs/14_data-collection.md -->
새 제품 가격은 직접 적은 가격, AI가 추정한 가격, 온라인 판매 가격, 예시 가격 순서로 골라요. 지금 진단 화면은 AI의 가격 추정을 받지 않아요.
온라인 판매 가격은 국가데이터처 자료에서 하루 한 번 모으고 드라이기, 선풍기, 패딩·점퍼, 청바지, 운동화, 구두에만 있어요. 나머지는 예시 가격이에요.
휴대폰과 이어폰은 기종별 수리비를 보여 줘요. 표에 없는 기종은 비슷한 기종 묶음의 범위로 알려 줘요. 진단이 안 될 때도 고장별 수리비 표는 볼 수 있어요.

## 서비스센터와 수리점 연결
<!-- id: repair-contact | status: 일부 확인 필요 | tags: 서비스센터 번호, 전화번호, 삼성, LG, 쿠쿠, 다이슨, 쿠첸, SK매직, 샤오미, 애플, 코웨이, 위니아, 필립스, 1372 | src: app/src/data/repair-links.ts#MAKERS, app/src/lib/contacts.ts#contactSteps, app/src/data/repair-shops.ts#PARTNER_SHOPS -->
만든 회사를 알면 그 회사의 서비스센터를 먼저 알려 줘요. 번호는 삼성 1588-3366, LG 1544-7777, 쿠쿠 1588-8899(렌탈은 1577-0010), 다이슨 1588-4253, 쿠첸 1577-2797, SK매직 1600-6446, 샤오미 070-8015-1154, 애플 080-333-4000이에요. 전화하기 전에 공식 홈페이지에서 한 번 더 확인해 주세요.
회사를 모르면 라벨의 제조원, 산 곳, 근처 수리점 순서로 안내해요. 업체가 수리를 거부하면 1372 소비자상담센터에 물어볼 수 있어요.
확인 필요: 코웨이, 위니아, 필립스는 공식 번호를 확인하지 못해서 번호 대신 홈페이지를 알려 줘요. 고칠지도와 제휴한 수리점은 아직 없어요.

## 가까운 수리점 찾기
<!-- id: nearby | status: 확인됨 | tags: 카카오맵, 위치, 20km, 거리, 길찾기 | src: preview/diagnose/ui.js#searchPlaces, preview/diagnose/location-terms.html -->
카카오맵에서 서비스센터, 수리점, 수선집을 최대 3곳 찾아 이름, 주소, 거리, 전화, 길찾기를 보여 줘요. 현재 위치로 찾으면 20km 안에서 가까운 순서예요.
위치는 동의하고 버튼을 누를 때만 카카오에 보내고 고칠지도는 저장하지 않아요. 동의하지 않으면 동네 이름으로 찾아요. 예약 기능은 없어요.

## 가까운 의류수거함 찾기
<!-- id: clothing-bin | status: 확인됨 | tags: 의류수거함, 옷 버리기, 헌옷, 2km, 지역 | src: preview/diagnose/bins.js, preview/diagnose/bins.json, preview/README.md, preview/diagnose/location-terms.html -->
옷, 신발, 가방을 바꾸라는 결과에서 2km 안의 의류수거함을 최대 3곳까지 지도와 목록으로 보여 줘요.
자료는 전국의류수거함표준데이터이고 2026-12-30에 받은 44개 시군구, 약 14,000곳이 들어 있어요. 자료가 없는 지역은 카카오맵과 네이버 지도 검색으로 이어 줘요. 수거함이 옮겨졌거나 없어졌을 수 있어요.

## 날씨: 수리점 가기 좋은 날
<!-- id: weather | status: 확인됨 | tags: 날씨, 가기 좋은 날, 지역 고르기, 배터리, 습기 | src: preview/diagnose/weather.js, preview/diagnose/ui.js#wxHtml, preview/README.md -->
첫 화면에서 날씨를 보고 수리점에 가기 좋은 날을 알려 줘요. 위치에 동의하거나 17개 시·도 가운데 하나를 고르면 볼 수 있어요.
추운 날의 배터리나 습한 날의 옷·신발처럼 날씨 때문일 수 있는 증상에는 결과 화면에도 안내가 나와요. 날씨는 고치기·바꾸기 결론을 바꾸지 않아요. 설, 추석, 대체공휴일은 반영하지 못하니 가기 전에 전화로 확인하세요.

## 냉장고와 세탁기 전기 사용량
<!-- id: energy | status: 확인됨 | tags: 전기 사용량, 전기요금, 에너지, 등급, 모델명, 김치냉장고 | src: preview/diagnose/energy.js, preview/diagnose/ui.js#enHtml, preview/README.md -->
냉장고, 김치냉장고, 세탁기의 결과 화면에서 모델명으로 등록된 전기 사용량을 찾고 새로 살 제품과 비교할 수 있어요. 버튼을 누를 때만 찾아요.
새 제품일 때 정해진 방법으로 잰 값이라 실제 사용량과 달라요. 고치기·바꾸기 결론은 바꾸지 않아요. 오래된 제품은 등록돼 있지 않을 수 있고, 위험한 증상이 있으면 보이지 않아요.

## 의견 보내기와 수리 결과 알려 주기
<!-- id: feedback | status: 일부 확인 필요 | tags: 도움이 됐나요, 피드백, 수리 결과, 낸 돈, 전화번호가 틀렸어요, 신고 | src: preview/diagnose/ui.js#reportForm, preview/diagnose/ui.js#wrongBody, app/src/lib/costs.ts#withPaid -->
결과 아래의 "도움이 됐나요?"에서 👍나 👎를 누를 수 있어요. 세탁기, 냉장고, "그 외" 가전의 결과에는 없어요.
서버 저장에 동의한 지난 진단을 열면 실제 고장 원인과 낸 돈을 알려 줄 수 있어요. 서로 다른 5명 이상 모인 값만 이름 없이 수리비 안내에 써요.
서비스센터 안내의 "전화번호가 틀렸어요"를 누르면 물건 종류와 회사 이름만 보내요.
확인 필요: 신고한 번호를 고치는 데 걸리는 시간은 정해진 자료가 없어요.

## 개인정보와 동의
<!-- id: privacy | status: 일부 확인 필요 | tags: 개인정보, 동의, 처리방침, 나이, 만 14세, 익명 | src: preview/diagnose/privacy.html, preview/diagnose/location-terms.html, preview/diagnose/ui.js#consentView, docs/11_ai-openrouter.md -->
동의는 기록 저장, AI 진단, 위치 이용 세 가지로 나눠 받고, 모두 거절해도 진단할 수 있어요. 이름, 전화번호, 주소, 이메일은 받지 않아요.
위치는 만 14세 미만이면 쓸 수 없어요. 자세한 내용은 진단 화면의 "개인정보 처리방침"(v12)과 "위치 이용약관"(v3)에 있어요. 문서와 다르면 화면의 처리방침과 약관이 맞아요.
확인 필요: AI 진단을 쓸 수 있는 나이 기준은 화면에 없어요. 정식 공개 전에 정해야 할 일로 남아 있어요.

## 화면과 기기 지원
<!-- id: support-browser | status: 일부 확인 필요 | tags: 브라우저, 크롬, 엣지, 삼성 인터넷, 아이폰, 안드로이드, 지원 기기 | src: preview/README.md, preview/diagnose/ui.js#speakBtn -->
웹 브라우저에서 써요. 말로 설명하기는 마이크를 허락해야 하고, 자료에는 크롬, 엣지, 삼성 인터넷에서 된다고 적혀 있어요. 결과 읽어 주기는 휴대폰이나 크롬, 엣지에서 들을 수 있다고 안내해요.
확인 필요: 지원하는 기기와 브라우저 버전의 정식 목록은 없어요. 아이폰 사파리에서 말로 설명하기가 되는지도 자료로 확인하지 못했어요.
