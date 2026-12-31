---
id: GCJ-DOC-05
title: 고칠지도 운영자용 오류 대응 안내서
source: docs/09, docs/11, docs/13, docs/14, docs/15, AI 진단 서버 코드
version: 1.0.0
updated: 2026-12-31
access: operator
---
운영자가 보는 안내서예요. 일반 사용자의 질문에는 검색 결과로 주지 마세요.

## AI 진단 서버의 오류 코드
<!-- id: ai-codes | status: 확인됨 | tags: no_user, no_consent, user_limit, global_limit, busy, upstream, timeout, bad_answer, no_key, bad_request, 429, 502, 503 | src: docs/11_ai-openrouter.md, supabase/functions/ai-diagnose/index.ts -->
- 400 bad_request: 물건 번호가 없거나, 사진과 설명이 모두 없거나, 사진이 너무 큼
- 401 no_user: 익명 로그인 토큰이 없거나 만료됨
- 403 no_consent: AI 진단 동의가 없거나 철회됨
- 405 method: POST가 아닌 방법으로 부름
- 429 user_limit, global_limit: 한 사람 하루 5번, 전체 하루 40번을 넘음
- 429 busy: 무료 AI의 한도나 혼잡
- 502 upstream, timeout, bad_answer: AI 회사 오류, 늦음, 읽을 수 없는 답
- 503 no_key: 서버에 AI 키가 하나도 없음
사용자 화면은 이 오류들이 나면 기본 진단으로 넘어가요.

## AI 진단이 계속 실패할 때 확인 순서
<!-- id: ai-fail-steps | status: 확인됨 | tags: AI 장애, 키, 한도, 모델, OpenRouter 설정 | src: docs/11_ai-openrouter.md, docs/15_monitoring.md -->
1. 오류 코드를 봐요. no_key면 Supabase의 Edge Functions Secrets에 GEMINI_API_KEY나 OPENROUTER_API_KEY가 있는지 확인해요. 키 값은 채팅, 문서, GitHub에 적지 않아요.
2. busy면 Google AI Studio의 사용 한도를 봐요. 시간이 지나야 풀리는 경우가 있어요.
3. upstream이면 응답의 detail에서 모델마다 실패한 까닭을 봐요. 없어진 모델이면 비밀 값 GEMINI_MODELS로 바꿀 수 있어요.
4. OpenRouter에서 404 "ZDR violation"이 나오면 계정의 Privacy 설정에서 무료 모델 허용과 ZDR 전용 설정을 확인해요.

## 서비스 모니터링 화면의 경고
<!-- id: monitor | status: 확인됨 | tags: 모니터링, 경고, 80%, 20%, 14일, 사용량, 실패율 | src: docs/15_monitoring.md, preview/monitor/monitor-core.js -->
관리자 계정으로 로그인해서 보는 화면이에요. 세 가지를 기준과 비교해요.
- AI 사용량: 하루 한도의 80%(32번) 이상이면 경고
- AI 답변 실패율: 지난 7일에 20% 이상이면 경고. 물어본 것이 10번이 안 되면 "확인 못 함"
- 새 제품 가격: 14일을 넘었거나 가격이 없는 물건이 있으면 경고
화면을 열 때와 "새로 고침"을 누를 때만 확인하고, 경고를 알림으로 보내지는 않아요.

## 모니터링 에이전트의 이상 감지
<!-- id: agent | status: 확인됨 | tags: 에이전트, 이상 감지, 대응 방안, 상태 확인 | src: preview/admin/agent-core.js, docs/15_monitoring.md, docs/superpowers/specs/2026-12-30-monitoring-agent-design.md -->
관리자가 버튼을 누르면 DB, AI 진단 서버, 판정 API, 요금표 수집, 요금 변경, 진단이 맞은 비율 6가지를 확인하고 대응 방안을 보여 줘요. 문제가 있을 때만 AI에게 한 번 물어요. 요금표를 다시 수집하는 일은 사람이 승인해야 해요.
진단이 맞은 비율은 실제 원인을 아는 수리 결과가 10건 모일 때까지 "확인 못 함"으로 나와요. 고장이 아니에요.

## 자동 수집이 멈추거나 막혔을 때
<!-- id: collect | status: 확인됨 | tags: 수집, 요금표, 25시간, 403, 답의 모양이 다름, Cron | src: docs/14_data-collection.md -->
- "25시간 넘게 멈춤": 데이터베이스의 cron.job_run_details와 net._http_response 기록에서 마지막 실행 결과를 봐요.
- "저쪽에서 막음": 그 사이트가 서버 접속을 막은 것이에요. 피해 가지 말고 그 수집을 끄고 사람이 직접 확인해요.
- "답의 모양이 다름": 금액이 거의 없는 화면이 온 것이에요. 주소가 바뀌었는지 보고 core.js의 PAGES를 고쳐요.
요금이 바뀌었다는 표시는 알림일 뿐이고, 수리비 값은 사람이 확인해서 app/src/data에서 고쳐요.

## 다른 팀용 API v1의 실패 응답
<!-- id: api-v1 | status: 일부 확인 필요 | tags: API, INVALID_INPUT, UNAUTHORIZED, RATE_LIMITED, AI_FAILED, SEARCH_FAILED, NOT_CONFIGURED | src: docs/13_api-v1.md -->
- 400 INVALID_INPUT, INVALID_JSON: 빠지거나 틀린 항목, 깨진 JSON
- 401 UNAUTHORIZED: 접근 키가 없거나 틀림(진단, 수리점 검색)
- 413 BODY_TOO_LARGE, 415 UNSUPPORTED_MEDIA_TYPE: 요청이 크거나 형식이 다름
- 429 RATE_LIMITED: 모든 팀을 합친 하루 횟수를 다 씀(진단 20번, 수리점 검색 200번)
- 502 AI_FAILED, SEARCH_FAILED: Gemini나 카카오가 실패함
- 503 NOT_CONFIGURED: 서버에 필요한 키가 없음
판정 API는 접근 키 없이 쓸 수 있어요.
확인 필요: 다른 팀이 접근 키를 신청하고 받는 절차는 자료에 없어요.

## 개인정보 유출이 의심될 때
<!-- id: incident | status: 일부 확인 필요 | tags: 유출, 사고 대응, 키 교체, 공지 | src: docs/09_privacy-admin.md -->
관리 문서에 적힌 순서는 이래요.
1. "캡차·익명 가입 끄기"라고 적혀 있어요. 새 익명 가입을 막는 단계예요.
2. 키를 새것으로 바꿔요.
3. 어떤 정보가 얼마나 영향을 받았는지 확인해요.
4. 처리방침 화면에 알려요.
확인 필요: 관계 기관 신고와 사용자 통지의 기한은 이 자료에 없어요. 실제 사고라면 개인정보보호위원회의 안내를 바로 확인하세요.
