# 고칠지도 기술 설계서 (Day 04)

> 전체 기술 설계(아키텍처, ERD, AI, 보안, 역할, 개발 순서, 테스트·배포)는 저장소 맨 위 [TDD.md](../TDD.md)에 있어요. 이 문서는 Day 04 진단 기록 저장 범위만 다뤄요.

## 오늘 구현 범위
1. 진단 결과를 서버(Supabase)에 저장하고, 첫 화면 "지난 진단 다시 보기"에서 다시 조회
2. 결과 화면 👍/👎 피드백 저장·수정 (도움 됨 비율 지표용)
3. 기록 지우기 (내 기록과 피드백 삭제)

사진·동영상·위치는 서버에 보내지 않는다. 진단은 지금처럼 기기 안에서 하고, 결과 텍스트만 저장한다.

## 시스템 구조
| 구성 요소 | 기술 | 역할 |
|---|---|---|
| 프론트엔드 | 정적 HTML/JS (preview/diagnose), Next.js 앱(app/) | 3단계 진단 화면, 결과, 기록 |
| 백엔드 | Supabase REST(PostgREST) + Next.js API Routes(app/, Gemini 호출용) + Supabase Edge Function `ai-diagnose`(시험판 AI) | 기록 저장 API, AI 키 보호 |
| 데이터베이스 | Supabase PostgreSQL (서울 리전) | diagnoses, feedback 테이블 |
| AI | 시험 페이지: 기기 안 MobileNet 사진 확인 → (동의 시) Google Gemini API 무료 등급(막히면 OpenRouter 무료 모델), 실패하면 규칙 / 앱: Google Gemini API | 사진·증상으로 원인 후보와 다음 행동 |
| 인증 | Supabase 익명 로그인 | 가입 없이 기기별 사용자 ID, RLS 기준 |
| 배포 | GitHub Pages (테스트 사이트), Vercel (정식 예정) | |

데이터 흐름: 브라우저 → (기기 안 사진 확인·진단) → 결과 화면 → `cloud.js` → Supabase Auth(익명 토큰) → PostgREST `/rest/v1/diagnoses` → PostgreSQL(RLS) → 첫 화면에서 다시 조회

## 테이블 (supabase/schema.sql)
- `diagnoses`: id(PK), user_id(FK → auth.users), category, item, brand, symptom, age, verdict, repair_min, repair_max, created_at
- `feedback`: diagnosis_id(PK+FK → diagnoses, 1:1), user_id(FK), helpful, updated_at
- 관계: auth.users 1:N diagnoses, diagnoses 1:1 feedback, 진단 삭제 시 피드백도 삭제(cascade)

## 보안
- 두 테이블 모두 RLS 켬. SELECT/INSERT/DELETE(진단), SELECT/INSERT/UPDATE/DELETE(피드백) 모두 `auth.uid() = user_id`
- anon(로그인 전) 역할은 테이블 접근 권한 없음
- 브라우저에는 공개용 publishable 키만 `preview/diagnose/config.js`에 둔다. service_role 키는 쓰지 않는다
- Gemini·카카오 REST 키는 서버 환경변수(`GEMINI_API_KEY`, `KAKAO_REST_API_KEY`), 시험판 AI 키는 Supabase 비밀 값

## 오류 처리
- 저장 실패·인터넷 끊김: 진단은 그대로 보여 주고 이 기기(localStorage) 기록만 남김
- 피드백 저장 실패: "의견을 저장하지 못했어요" 안내 후 다시 누를 수 있음
- 요청은 8초 후 중단
