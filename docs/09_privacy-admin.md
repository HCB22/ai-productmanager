# 🔐 고칠지도 개인정보 관리 문서 (MVP 규모)

> 강의 「법적으로 관리해야 하는 문서 및 기록」에 맞춘 운영 문서예요. 고칠지도는 운영자 1명(변희철)의 교육용 MVP라 규모에 맞게 간단히 적고, 정식 출시 전에 다시 검토해요.
> 처리방침(공개): [`preview/diagnose/privacy.html`](../preview/diagnose/privacy.html) · DB 점검: [`docs/08`](08_db-privacy-checklist.md)

## 1. 개인정보 내부 관리계획 (요약)

| 항목 | 내용 |
|---|---|
| 개인정보 보호책임자 | 변희철 (운영자 1명, 개인정보취급자도 본인뿐) |
| 처리하는 정보 | 익명 사용자 ID, 진단 결과(품목·증상·결론 등), 👍/👎, 수리 결과(실제 원인·낸 돈, 선택), 동의 이력, 익명 이용 통계. 이름·연락처·사진·위치 없음 |
| 최소 수집 | 증상 속 전화번호·이메일은 DB 트리거가 저장 전에 가림. 사진은 기기 안에서만 처리 |
| 접근 통제 | 모든 테이블 RLS(본인 행만). 관리자는 Supabase 대시보드로만 접근. 수집 관리 화면(12-29, [docs/14](14_data-collection.md))은 수집 기록과 수리 결과의 건수만 보여 주고 사용자 한 사람의 기록은 볼 수 없음. service_role 키는 앱·Git에 두지 않음 |
| 접근 권한 관리 | 권한을 주거나 바꾸면 아래 2장에 날짜와 함께 기록 |
| 접속기록 | 아래 3장 |
| 보유·파기 | 진단·이벤트 1년, 1년 미사용 익명 계정 삭제(pg_cron 매일 03:00 KST), 하루 횟수 기록 7일 |
| 암호화 | 전송 HTTPS, 저장은 Supabase 기본 디스크 암호화. 비밀번호는 받지 않음 |
| 점검 | 기능을 바꿀 때마다 Supabase Security Advisor 확인, 처리방침·이 문서 갱신 |
| 사고 대응 | 유출이 의심되면 ① 캡차·익명 가입 끄기 ② 키 교체 ③ 영향 범위 확인 ④ 처리방침 화면에 공지 |

## 2. 접근 권한 관리 기록 (부여·변경·말소)

| 날짜 (KST) | 대상 | 내용 | 근거 |
|---|---|---|---|
| 2026-12-21 | 운영자(변희철) | Supabase 프로젝트 gochiljido 소유자 = 유일한 관리자 | 프로젝트 생성 |
| 2026-12-21 | authenticated(익명 사용자) | diagnoses 조회·등록·삭제, feedback 조회·등록·수정·삭제 (본인 행만) | PR 24 |
| 2026-12-21 | anon(로그인 전) | 모든 테이블 권한 회수 | PR 24 |
| 2026-12-21 | service_role(서버) | events 등록 (앱 서버 환경변수에만 키 보관, 아직 배포 안 함) | PR 29 |
| 2026-12-21 | authenticated | diagnoses 수정·TRUNCATE 등 불필요 권한 회수 | PR 31 |
| 2026-12-21 | authenticated | events: 내 진단의 diagnose 이벤트만 등록 | PR 35 |
| 2026-12-21 | anon·authenticated | public 새 테이블·시퀀스 기본 권한 말소 | PR 36 |
| 2026-12-21 | authenticated | consents 조회·등록·수정(본인 행만), 진단 저장은 동의가 있을 때만 | PR 37 |
| 2026-12-21 | authenticated | profiles(닉네임) 조회·등록·수정(본인 행, 동의 있을 때만), `delete_my_account()` 실행(자기 익명 계정만) / anon은 실행 권한 없음 | 이번 PR |
| 2026-12-29 | 수집 관리자(`collect_admins`에 넣은 이메일 계정) | 수집 기록 조회, 다시 수집. 사용자 기록 권한은 없음 | [docs/14](14_data-collection.md) |
| 2026-12-29 | authenticated | repair_reports(수리 결과) 조회·등록·수정·삭제(본인 행만) |  [docs/14](14_data-collection.md) |
| 2026-12-29 | anon·authenticated | `repair_stats()` 실행: 서로 다른 5명 이상 모인 낸 돈의 범위만 | [docs/14](14_data-collection.md) |

## 3. 개인정보처리시스템 접속기록

- **무엇을 남겨야 하나**: 개인정보취급자(여기서는 운영자)가 개인정보처리시스템(Supabase)에 접속해 조회·수정·삭제한 기록. 일반 사용자의 앱 이용 기록 전체가 아니에요.
- **지금 상태**: Supabase가 API·인증·DB 로그를 남기지만 **무료 플랜은 보관 기간이 짧아** 1년 기준을 채우지 못해요.
- **MVP 계획**: 운영자가 대시보드에서 실제 사용자 기록을 열람·수정·삭제할 때마다 아래 표에 직접 적어요(날짜, 한 일, 이유). 테스트 데이터만 다룰 땐 적지 않아요.
- **정식 출시 계획**: 유료 플랜 전환 + 로그 외부 보관(Log Drain 등)으로 1년 이상 자동 보관. 관리자 화면(F6)을 만들면 관리자 조회를 DB 표에 자동 기록.

| 날짜 (KST) | 접속자 | 한 일 | 이유 |
|---|---|---|---|
| 2026-12-21 | 변희철 | 테스트 진단 기록 확인 (가상 데이터) | 기능 테스트 |

## 4. 개인정보 처리 위탁·외부 서비스

| 업체 | 하는 일 | 전달 정보 | 위치 | 약관·처리방침 |
|---|---|---|---|---|
| Supabase | DB·익명 인증 | 1장의 처리 정보 | 대한민국(서울 리전) | [Privacy](https://supabase.com/privacy) · [DPA](https://supabase.com/legal/dpa) |
| Cloudflare (Turnstile) | 봇 가입 차단 | 브라우저 신호 | 해외 | [Turnstile Privacy](https://www.cloudflare.com/turnstile-privacy-policy/) |
| Kakao (지도 SDK) | 가까운 수리점 검색 | 위치(12-23부터 [위치 이용약관](../preview/diagnose/location-terms.html)에 동의한 사람만)·동네 이름(누를 때만, 고칠지도 저장 안 함) | 대한민국 | [카카오 개인정보처리방침](https://www.kakao.com/policy/privacy) |
| OpenMeteo GmbH (Open-Meteo) | 날씨 예보로 가기 좋은 날 안내 (12-28~) | 소수 첫째 자리로 뭉갠 위치(위치 이용약관 v2에 동의한 사람만) 또는 고른 시·도의 대표 좌표, 접속 IP. 고칠지도 저장 안 함 | 스위스 (국외 이전) | [Open-Meteo Terms](https://open-meteo.com/en/terms) · 비상업용 무료(하루 1만 회 미만), 기록 최대 90일 |
| GitHub Pages | 시험판 호스팅 | 접속 IP 등 | 미국 | [GitHub Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement) |
| Google LLC (Gemini API 무료 등급) | **시험판 AI 진단, 1순위** (별도 동의한 사람만, 12-22~) | 줄인 사진·동영상 장면·라벨 사진, 증상(연락처 가림), 물건 종류, 제품 이름, AI 도우미에 적은 질문(12-31~, 개인정보 모양 가림) | 미국 (국외 이전) | [Gemini API 약관](https://ai.google.dev/gemini-api/terms) · [Google Privacy](https://policies.google.com/privacy) · 무료 등급은 학습·사람 검토에 쓰일 수 있음 |
| OpenRouter (중계) → Google Gemma 4 / NVIDIA Nemotron 3.5 VL (무료 모델) | **시험판 AI 진단, 예비** (Gemini가 막힐 때만, 12-21~) | 줄인 사진·동영상 장면·라벨 사진, 증상, 물건 종류, 제품 이름 | 미국 (국외 이전) | [OpenRouter Privacy](https://openrouter.ai/privacy) · 무료 모델은 제공사가 기록·학습에 쓸 수 있음 |
| Google LLC (Gemini API 유료 등급) | 정식 서비스 후보: 사진·증상 AI 분석 (app/ 코드가 Gemini를 씀, 12-22) | 줄인 사진, 증상 | 미국 (국외 이전) | [Gemini API 약관](https://ai.google.dev/gemini-api/terms) · 유료 등급은 입력을 학습에 쓰지 않음 |

시험판 AI 진단(Gemini, 예비 OpenRouter)은 처리방침 v12 6장에 국외 이전 항목을 적고, 사진·증상 설명을 보내기 전 별도 동의 화면을 둠([docs/11](11_ai-openrouter.md)). 정식 서비스에서 Gemini 유료 등급이나 다른 회사 모델로 바꾸면 처리방침의 받는 곳·보관 항목과 동의 문구 버전(AI_VERSION)을 올려 다시 동의받기.

**위치 v2 (12-28)**: 날씨 안내 목적과 받는 곳(Open-Meteo)을 더해 동의를 다시 받음. 정식 공개 전 위치·국외 이전 동의 문구를 전문가에게 확인하기 ⬜

**위치 (12-23)**: 위치를 쓰기 전에 고칠지도가 직접 동의를 받고, 동의 사실은 이 기기(`fot-loc`)에만 둠. 위치는 기기에서 카카오로 바로 가고 고칠지도 서버를 거치지 않음.
- ⬜ 정식 출시 전 확인할 것: 위치를 저장하지 않는 지금 방식에 위치정보법이 어떻게 적용되는지, 위치기반서비스 사업자 신고가 필요한지 관할 기관에 문의. 아직 확인하지 않았음
- ⬜ 만 14세 미만 보호자 동의 방법 없음 → 약관에서 위치 이용 제외(본인 확인은 없음)
