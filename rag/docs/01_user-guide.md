---
id: GCJ-DOC-01
title: 고칠지도 사용설명서
source: 진단 화면 코드(preview/diagnose), 판정 규칙(app/src/lib), 처리방침, 위치 이용약관
version: 1.0.0
updated: 2026-12-31
access: public
---
고칠지도 시험판을 처음 쓰는 분을 위한 설명서예요.

## 고칠지도는 어떤 서비스인가요
<!-- id: intro | status: 확인됨 | tags: 소개, 목적, 시험판, 주소, 접속 | src: preview/README.md, preview/diagnose/ui.js#homeView -->
고칠지도는 고장 난 물건의 사진이나 증상으로 원인을 짐작하고, 고칠지 바꿀지와 맡길 곳을 알려 주는 서비스예요. 가전제품과 옷·가방·신발을 진단할 수 있어요.
지금은 시험판이고 웹 주소로 열어요. 홈페이지는 https://hcb22.github.io/ai-productmanager/preview/ , 진단 화면은 https://hcb22.github.io/ai-productmanager/preview/diagnose/ 예요. 앱을 설치하거나 회원가입할 필요가 없어요.

## 처음 시작하는 방법
<!-- id: start | status: 확인됨 | tags: 시작, 비회원, 회원가입, 로그인, 닉네임, 별명 | src: preview/diagnose/ui.js#nickView, preview/diagnose/ui.js#consentView -->
1. 진단 화면에서 "비회원으로 시작하기"를 눌러요.
2. 화면에서 부를 별명을 2~12자로 적어요. 적기 싫으면 "건너뛰기"를 누르면 자동 별명이 정해져요. 실명, 전화번호, 이메일은 넣지 마세요.
3. 기록 저장을 고르세요. "동의하고 시작하기"는 진단 결과를 서버에 1년 보관하고, "기록 저장 없이 시작하기"는 이 기기에만 남겨요. 어느 쪽을 골라도 진단은 똑같이 쓸 수 있어요.

## 1단계: 고장 난 물건 고르기
<!-- id: step1-item | status: 확인됨 | tags: 물건 고르기, 품목, 회사, 브랜드, 기종, 그 외 | src: preview/diagnose/ui.js#s1View, preview/diagnose/ui.js#modelSection, app/src/data/repair-links.ts#BRANDS -->
"가전제품"이나 "옷·가방·신발"을 고르고 물건을 하나 눌러요. 가전은 어느 회사 제품인지도 고를 수 있고, 모르면 "다른 회사·모름"으로 두면 돼요.
목록에 없는 가전은 맨 끝의 "그 외 (목록에 없어요)"를 누르고 제품 이름을 적어요. 이름을 적어야 "다음"이 눌려요.
휴대폰과 이어폰은 기종을 고르거나 적으면 그 기종의 수리비를 볼 수 있어요. 모르면 넘어가도 돼요.

## 2단계: 사진 찍기
<!-- id: step2-photo | status: 확인됨 | tags: 사진, 촬영, 라벨, 명판, 동영상, 소리 | src: preview/diagnose/ui.js#s2View, preview/diagnose/ui.js#LABEL_SPOT, app/src/lib/media.ts#MAX_VIDEO_MB -->
"사진 찍기"를 누르고 밝은 곳에서 물건이 화면에 다 들어오게 찍어요. 옷·가방·신발은 망가진 곳을 가까이 찍어요. 사진이 없으면 "사진 없이 다음"을 눌러도 돼요.
가전은 라벨(명판) 사진을 더 올릴 수 있어요. 라벨은 회사 이름과 모델명이 적힌 작은 스티커이고, 어디에 있는지 화면이 그림으로 알려 줘요.
이상한 소리가 나면 "더 정확하게: 소리 동영상 올리기"를 펼쳐 30초 안의 동영상을 올려요. 200MB까지 되고, 30초보다 길면 앞의 30초만 살펴봐요.

## 3단계: 증상 고르고 진단하기
<!-- id: step3-symptom | status: 확인됨 | tags: 증상, 말로 설명하기, 마이크, 음성, 200자, 진단하기 | src: preview/diagnose/ui.js#s3View, preview/diagnose/ui.js#SYMPTOM_MAX -->
보기 중에서 증상을 누르거나, "말로 설명하기"로 말하거나, 직접 200자까지 적어요. 산 지 얼마나 됐는지도 골라요.
제품 이름, 산 가격, 산 곳은 선택이에요. 산 가격을 적으면 그 가격을 기준으로 수리비와 비교해요.
사진이나 증상 가운데 하나가 있으면 "진단하기"를 누를 수 있어요. 처음 진단할 때는 AI에게 맡길지 한 번 여쭤봐요.

## 결과 화면 보는 방법
<!-- id: read-result | status: 확인됨 | tags: 결과, 결론, 가능성, 수리비, 할 일, 자세히 보기 | src: preview/diagnose/ui.js#resultView, app/src/lib/verdict.ts#VERDICT_TEXT, app/src/lib/recommend.ts -->
결과는 위에서부터 결론, 직접 고칠지 맡길지에 대한 추천, 짐작한 원인과 가능성(높음·보통·낮음), 고치는 값과 새 제품 값, 먼저 확인할 것, 지금 할 일 순서로 나와요.
결론은 "직접 고쳐 보세요", "고치는 게 이득이에요", "고민해 볼 만해요", "바꾸는 걸 추천해요" 네 가지예요. 바꾸기 결론일 때는 "바꾸기 전에 먼저 확인해 보세요"가 먼저 나오고 그 아래에 결론이 나와요.
다른 원인과 확인 방법은 "자세히 보기"에 있어요. 결과는 짐작이라 실제와 다를 수 있어요.

## 글씨 크게 보기와 소리로 듣기
<!-- id: easy-mode | status: 확인됨 | tags: 큰 글씨, 글씨 크기, 읽어 주기, 음성, 어르신, 시니어, 다크모드 | src: preview/diagnose/ui.js#applyEasy, preview/diagnose/ui.js#speakBtn, preview/README.md -->
처음에는 큰 글씨로 열려요. 위쪽의 "글씨 작게"와 "글씨 크게" 버튼으로 바꿀 수 있고, 고른 크기는 이 기기에 기억돼요.
결과 화면의 "결과 읽어 주기"를 누르면 결과를 소리로 들을 수 있어요. 한 번 더 누르면 멈춰요.
밝은 화면과 어두운 화면은 휴대폰이나 컴퓨터의 설정을 따라가요. 따로 누르는 버튼은 없어요.

## 가까운 수리점 찾는 방법
<!-- id: find-shop | status: 확인됨 | tags: 수리점, 서비스센터, 수선집, 위치, 지도, 길찾기, 동네 이름 | src: preview/diagnose/ui.js#nearView, preview/diagnose/ui.js#searchPlaces, preview/diagnose/location-terms.html -->
맡기라는 결과가 나오면 "내 위치에서 가까운 곳 찾기"를 눌러요. 위치 이용에 동의하면 20km 안에서 가까운 순서로 3곳까지 이름, 주소, 거리, 전화번호(있을 때), 길찾기를 보여 줘요.
위치를 쓰고 싶지 않으면 "동네 이름으로 찾기"를 눌러 "대구 수성구 범어동"처럼 적어요. 만 14세 미만은 위치 대신 동네 이름으로 찾아 주세요.
카카오맵 검색 결과라서, 가기 전에 전화로 확인해 주세요.

## 서비스센터에 전화하거나 가족에게 보내는 방법
<!-- id: call-share | status: 확인됨 | tags: 전화, 서비스센터, 증상 요약, 가족, 공유, 카카오톡, 문자 | src: preview/diagnose/ui.js#openCall, preview/diagnose/ui.js#shareSection -->
가전을 서비스센터에 맡기는 결과에서는 "전화할 때 보여 줄 화면"을 누를 수 있어요. 제품, 모델명, 증상, 산 지 얼마나 됐는지가 큰 글씨로 나와서 그대로 읽으면 돼요.
"가족에게 결과 보내기"를 누르면 휴대폰의 공유 창이 열리거나 글이 복사돼요. 복사됐으면 카카오톡이나 문자에 붙여 넣으세요.

## 지난 진단 다시 보기와 지우기
<!-- id: history | status: 확인됨 | tags: 지난 진단, 기록, 삭제, 기록 지우기, 다른 기기 | src: preview/diagnose/ui.js#histView, preview/diagnose/ui.js#homeView, preview/diagnose/cloud.js#clear -->
첫 화면의 "지난 진단 다시 보기"에서 예전 결과를 다시 열 수 있어요. 이 기기에는 최근 10건까지 남고, 서버에서도 최근 10건을 불러와요. 사진과 위치는 남지 않아요.
"기록 지우기"를 누르면 이 기기의 기록과, 서버 저장에 동의했다면 서버의 기록까지 지워져요. 지운 기록은 되살릴 수 없어요.
세탁기, 냉장고, "그 외" 가전의 진단은 서버에 저장하지 않고 이 기기에만 남아요. 로그인이 없어서 다른 기기에서는 내 기록을 볼 수 없어요.

## 동의 설정 바꾸는 방법
<!-- id: settings | status: 확인됨 | tags: 동의, 철회, 설정, AI 끄기, 위치 끄기, 기록 저장 | src: preview/diagnose/ui.js#homeView, preview/diagnose/cloud.js#withdraw, preview/diagnose/privacy.html -->
첫 화면 맨 아래에서 언제든 바꿀 수 있어요.
- 기록 저장 설정: "기록 저장 없이"로 바꾸면 서버의 기록, 닉네임, 동의 기록과 익명 번호가 지워져요. 이 기기의 기록은 남아요.
- AI 진단: "AI 없이"를 고르면 그때부터 사진과 증상을 AI로 보내지 않아요. 이미 보낸 것은 AI 회사의 방침을 따라요.
- 위치 이용: 끄면 위치를 쓰지 않고, 다시 찾을 때 새로 여쭤봐요.
