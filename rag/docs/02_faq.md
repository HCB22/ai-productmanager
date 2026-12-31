---
id: GCJ-DOC-02
title: 고칠지도 자주 묻는 질문
source: 진단 화면 코드, 고장·수리점 자료(app/src/data), 처리방침, 홈페이지 질문, DB 규칙(supabase/schema.sql)
version: 1.1.0
updated: 2026-12-31
access: public
---
질문 하나가 청크 하나예요.

## 어떤 물건을 진단할 수 있나요?
<!-- id: items | status: 확인됨 | tags: 품목, 가전, 옷, 신발, 가방, 에어컨, 공기청정기, 그 외 | src: app/src/data/faults.ts#ITEMS, app/src/data/faults.ts#UNPRICED_ITEMS, app/src/data/faults.ts#OTHER_ITEM -->
가전은 무선 이어폰, 전기포트, 전자레인지, 드라이기, 무선 청소기, 휴대폰, 전기밥솥, 선풍기, 에어프라이어, 전기장판·전기요, 가습기, 세탁기, 냉장고를 진단해요. 옷·신발·가방은 패딩·점퍼, 청바지·바지, 셔츠·니트, 운동화, 구두, 가방을 진단해요.
에어컨이나 공기청정기처럼 목록에 없는 가전은 "그 외"를 누르고 이름을 적으세요. 원인을 짐작하고 물어볼 곳을 알려 드리지만, 값과 고치기·바꾸기 결론은 알려 드리지 않아요.

## 회원가입이나 로그인을 해야 하나요?
<!-- id: signup | status: 확인됨 | tags: 회원가입, 로그인, 비회원, 계정, 개인정보 | src: preview/diagnose/ui.js#nickView, preview/diagnose/privacy.html -->
아니요. 회원가입과 로그인 없이 바로 써요. 이름, 전화번호, 주소, 이메일은 받지 않아요. 화면에서 부를 별명만 정하고, 별명도 건너뛸 수 있어요.

## 돈을 내야 하나요?
<!-- id: fee | status: 일부 확인 필요 | tags: 요금, 무료, 유료, 결제, 비용 | src: preview/diagnose/ui.js#homeView, preview/diagnose/location-terms.html -->
지금 시험판에는 돈을 내는 화면이나 결제 기능이 없어요. 수리비, 출장비, 새 제품 값은 수리점이나 판매처에 따로 내는 돈이에요.
확인 필요: 정식으로 문을 연 뒤에도 무료인지는 정해진 자료가 없어요.

## AI 진단은 꼭 맞나요?
<!-- id: ai-accuracy | status: 일부 확인 필요 | tags: 정확도, AI, 틀림, 신뢰, 가능성 | src: app/src/lib/ai-notice.ts, preview/diagnose/ui.js#resultView, preview/README.md, preview/home.js -->
아니요. AI가 만든 답변이며 틀릴 수 있습니다. 그래서 원인마다 가능성을 높음·보통·낮음으로 적고, 직접 확인하는 방법을 함께 알려 드려요. 위험한 고장이면 꼭 전문가에게 맡기세요.
확인 필요: 실제 사용자의 진단이 몇 퍼센트나 맞는지는 아직 확인된 숫자가 없어요.

## AI 진단은 하루에 몇 번 쓸 수 있나요?
<!-- id: ai-limit | status: 확인됨 | tags: 하루 5번, 횟수, 한도, 제한, 내일 | src: supabase/schema.sql#ai_quota_take, supabase/schema.sql#ai_quota_refund, preview/diagnose/ui.js#aiLeftHtml, docs/11_ai-openrouter.md -->
한 사람이 하루 5번이고, 모든 사용자를 합쳐 하루 40번이에요. 둘 중 하나를 다 쓰면 그날은 기본 방식으로 진단해요. 횟수는 한국 시간 자정에 다시 시작해요.
AI가 붐비거나 오류로 답하지 못한 것은 횟수를 돌려드려요. 돌려드리는 것도 한 사람 하루 5번까지예요. 남은 횟수는 3단계 화면에 나와요.

## AI를 쓰지 않고도 진단할 수 있나요?
<!-- id: without-ai | status: 확인됨 | tags: AI 없이, 기본 진단, 기본 방식, 동의 거부 | src: preview/diagnose/ui.js#aiAskView, preview/diagnose/ui.js#runDiagnose, preview/src/demo.ts -->
네. "AI 없이 이 휴대폰에서만 살펴보기"를 고르면 증상을 정해 둔 고장 목록과 맞춰 보는 기본 방식으로 진단해요. 이때 사진은 밖으로 보내지 않아요.
기본 방식은 사진에서 제품이나 고장 난 곳을 알아보지 못해요. 그래서 증상을 고르거나 적어 주셔야 해요.

## 제 사진은 저장되나요?
<!-- id: photo-storage | status: 확인됨 | tags: 사진 저장, 개인정보, AI 학습, 구글, 미국, 국외 이전 | src: preview/diagnose/privacy.html, preview/diagnose/ui.js#photoNote, preview/diagnose/ui.js#aiAskView -->
고칠지도는 사진과 동영상을 저장하지 않아요. AI 진단에 동의하지 않으면 사진은 기기 밖으로 나가지 않아요.
AI 진단에 동의하면 진단할 때 사진과 증상 설명을 미국의 무료 AI(먼저 Google Gemini, 막히면 OpenRouter를 거친 무료 모델)로 보내요. 무료 AI라서 보낸 내용이 AI 회사의 학습에 쓰이거나 직원이 볼 수 있고, 고칠지도가 막거나 지울 수 없어요. 얼굴, 서류, 집 주소가 나오지 않게 물건만 찍어 주세요.

## 서버에 저장한 기록은 언제 지워지나요?
<!-- id: retention | status: 확인됨 | tags: 보관 기간, 1년, 삭제, 파기, 기록 | src: preview/diagnose/privacy.html, supabase/schema.sql#purge_expired_data -->
서버 저장에 동의한 진단 기록은 1년 보관하고 자동으로 지워요. 1년 동안 쓰지 않은 익명 번호도 지워져요. 그 전이라도 첫 화면의 "기록 지우기"를 누르면 바로 지워져요.
브라우저 데이터를 지우면 내 기록과 이어 주는 익명 번호가 사라져서 서버 기록을 다시 볼 수 없어요. 그 기록은 1년 뒤 자동으로 지워져요.

## 화면에 나온 수리비가 정확한가요?
<!-- id: cost-accuracy | status: 확인됨 | tags: 수리비, 가격, 예시 가격, 어림한 값, 견적, 출장비 | src: preview/README.md, preview/diagnose/ui.js#costCells, app/src/data/faults.ts#REF_SOURCE, app/src/data/repair-links.ts#visitFeeText -->
참고하는 값이고 견적이 아니에요. 실제 값은 점검한 뒤 달라질 수 있어요. 값 옆에 출처를 적고, 근거가 없는 값에는 "어림한 값"이라고, 표에서 가져온 새 제품 가격에는 "예시 가격"이라고 적어요.
세탁기와 냉장고는 공식 가격이 아닌 참고 범위예요. 출장비가 따로 붙을 수 있으니 맡기기 전에 "고치는 값과 출장비가 모두 얼마예요?"라고 물어보세요.

## 세탁기와 냉장고는 왜 고칠지 바꿀지 안 알려 주나요?
<!-- id: washer-fridge | status: 확인됨 | tags: 세탁기, 냉장고, 결론 없음, 참고 범위 | src: preview/README.md, preview/diagnose/ui.js#otherView -->
회사들이 고장별 수리비를 공개하지 않아서 비교할 공식 값이 없기 때문이에요. 대신 짐작한 원인, 참고 수리비 범위, 출장비 안내, 서비스센터 연결을 보여 드려요.
수리점에서 들은 값이 새 제품 값의 60%(5년 넘게 쓴 제품은 30%)를 넘으면 바꾸는 게 나을 수 있어요.

## 탄 냄새가 나거나 불꽃이 튀어요. 어떻게 해야 하나요?
<!-- id: danger | status: 확인됨 | tags: 탄 냄새, 연기, 불꽃, 스파크, 감전, 배터리 부풀음, 안전, 위험 | src: app/src/lib/checks.ts#STOP_NOW, app/src/lib/recommend.ts, app/src/data/faults.ts -->
바로 전원을 끄고 코드를 뽑으세요. 고칠 때까지 다시 켜지 마세요. 직접 열거나 고치지 말고 서비스센터에 맡기세요.
휴대폰 배터리가 부풀었으면 바로 쓰지 말고, 누르거나 뜯지 말고 서비스센터에 가져가세요. 전자레인지는 전원을 꺼도 안에 높은 전기가 남아 있으니 절대 분해하지 마세요.

## 고칠 수 없으면 어떻게 버리나요?
<!-- id: disposal | status: 일부 확인 필요 | tags: 버리기, 폐가전, 방문수거, 의류수거함, 기부, 주민센터 | src: app/src/data/repair-links.ts#eWasteAnswer, app/src/data/repair-links.ts#REPLACE_NOTE, preview/README.md -->
세탁기와 냉장고 같은 큰 가전은 폐가전 무상 방문수거(1599-0903, 평일 8~18시)를 예약해요. 작은 가전 1개는 가까운 주민센터의 폐가전 수거함에 넣어요.
옷·신발·가방은 깨끗하면 기부하고, 많이 낡았으면 의류수거함에 넣어요. 바꾸기 결과 화면에서 2km 안의 수거함을 3곳까지 찾아볼 수 있어요. 자료가 있는 시군구에서만 나와요.
확인 필요: 폐가전 규칙은 서울 강동구청 안내를 바탕으로 했고 지역마다 다를 수 있어요. 사는 곳의 주민센터에 확인해 주세요.

## 무상 수리(보증) 기간이 남았는지 알 수 있나요?
<!-- id: warranty | status: 확인 필요 | tags: 보증, 무상 수리, 보증 기간, AS | src: preview/diagnose/ui.js#otherView -->
고칠지도에는 내 제품의 보증 기간을 조회하는 기능이 없어요. LG전자와 삼성전자 세탁기·냉장고의 일반적인 보증 기간은 "보증·부품·빌린 제품 안내"에 있어요.
확인 필요: 내 제품에 남은 보증 기간은 산 날짜와 모델명을 준비해 만든 회사의 서비스센터에 물어보세요.

## 세탁기에 OE 같은 오류 코드가 떠요. 무슨 뜻인가요?
<!-- id: error-code | status: 확인 필요 | tags: 오류 코드, 에러 코드, OE, 4C, IE, 세탁기 | src: app/src/data/symptom-words.ts, app/src/data/faults.ts#UNPRICED_FAULTS -->
결과 화면의 "AI 도우미에게 물어보기"에 코드를 적으면 LG와 삼성 세탁기·냉장고의 주요 코드를 찾아 드려요. 진단할 때는 코드만 적으면 기본 방식은 원인을 찾지 못할 수 있으니 "물이 안 빠져요"처럼 증상을 함께 적어 주세요.
확인 필요: 다른 회사나 다른 제품의 오류 코드는 자료에 없어요. 제품 설명서나 만든 회사의 서비스센터에서 확인해 주세요.

## 결과를 보고 궁금한 점을 물어볼 수 있나요?
<!-- id: assistant | status: 확인됨 | tags: AI 도우미, 질문, 물어보기, 채팅, 하루 10번 | src: preview/diagnose/ui.js#askSection, rag/assistant/core.js#NO_EVIDENCE, supabase/migrations/20261231_rag_assistant.sql#ask_quota_take -->
네. 진단 결과 화면 아래쪽 "AI 도우미에게 물어보기"를 펼쳐 적으면 돼요. 고칠지도가 모아 둔 자료에서만 찾아 답하고, 답에 쓴 문서와 출처를 함께 보여 줘요. 자료에 없으면 확인할 수 없다고 말해요. AI 진단에 동의한 분만 쓸 수 있고, 한 사람이 하루 10번, 모두 합쳐 하루 40번까지예요. 질문은 저장하지 않아요.

## 휴대폰을 바꿔도 지난 진단을 볼 수 있나요?
<!-- id: change-device | status: 확인됨 | tags: 기기 변경, 다른 기기, 옮기기, 기록 이전 | src: preview/diagnose/cloud.js#session, preview/diagnose/ui.js#homeView -->
아니요. 로그인이 없고 기록은 진단한 기기의 브라우저와만 이어져 있어요. 다른 기기나 다른 브라우저로 기록을 옮기는 기능은 없어요. 남기고 싶은 결과는 "가족에게 결과 보내기"로 글을 보내 두세요.

## 앱스토어에서 앱으로 받을 수 있나요?
<!-- id: app-store | status: 일부 확인 필요 | tags: 앱, 앱스토어, 플레이스토어, 설치, 출시 | src: mobile/README.md, docs/13_api-v1.md -->
지금은 웹 주소로 여는 시험판이에요. 휴대폰 앱은 준비용 파일만 있고, 자료에는 실제 빌드를 아직 해 보지 못했다고 적혀 있어요.
확인 필요: 스토어에 올리는 날짜는 정해진 자료가 없어요.

## 궁금한 점이나 문제는 어디에 물어보나요?
<!-- id: contact | status: 일부 확인 필요 | tags: 문의, 고객센터, 연락처, 신고 | src: preview/diagnose/privacy.html, preview/diagnose/location-terms.html -->
처리방침에 적힌 문의처는 GitHub 문의 게시판(https://github.com/HCB22/ai-productmanager/issues)이에요. 누구나 볼 수 있는 곳이니 이름, 전화번호, 주소는 적지 마세요.
확인 필요: 고칠지도의 문의 전화, 이메일, 답변까지 걸리는 시간은 자료에 없어요.
