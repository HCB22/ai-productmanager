# 🔧 고칠지도

> **고장 난 물건, 사진이나 동영상 하나면 "고칠지 바꿀지" 알려 주고 맞는 수리처까지 이어 주는 AI 수리 판단 서비스**
>
> 주 사용자: **① 1인 가구 ② 시니어** (둘 다 해당하는 혼자 사는 어르신이 가장 절실)

🌐 **배포 사이트: [https://hcb22.github.io/ai-productmanager/preview/](https://hcb22.github.io/ai-productmanager/preview/)** · 바로 진단하기: [https://hcb22.github.io/ai-productmanager/preview/diagnose/](https://hcb22.github.io/ai-productmanager/preview/diagnose/)

AI 프로덕트 매니저 과정 15일 1인 프로젝트 (기획·디자인·개발 모두 변희철) (2026.12.15 ~ 2027.01.06)

## 📌 한눈에 보기
| 항목 | 내용 |
|------|------|
| 문제 | 1인 가구는 고장 나면 같이 판단해 줄 사람이 없고, 시니어는 서비스센터·수리점을 찾고 연락하기 어려움 → 방치하거나 버림 |
| 주 사용자 | ⭐ 1인 가구 (804만 가구, 국가데이터처 2024) + ⭐ 시니어 (65세 이상 1,051만 명, 통계청 2025). 겹치는 고령자 1인 가구 약 234만 |
| 보조 사용자 | 바쁜 맞벌이 가정, 고쳐 쓰고 싶은 친환경 관심층 |
| 해결 | 사진·**동영상(소리)** → AI가 보고 듣고 원인 추정 → 수리비 vs 새 제품 비교 → **서비스센터·수리점·쇼핑 링크로 바로 연결** |
| MVP 범위 | 소형 가전 + 의류 2개 카테고리 |
| PM 포인트 | ESG·자원순환, 수리점 연결 수수료 수익모델 |

## 🧭 서비스 흐름
```
📷 사진 또는 🎥 동영상(30초 이하) + 증상 버튼 + 브랜드 선택
   (선택) 제품 이름·모델명, 산 가격
   ↓
🤖 AI가 화면과 소리를 보고 고장 원인 후보 (가능성 순, 확인 방법 포함)
   ↓
💰 예상 수리비 vs 새 제품 가격 비교
   ↓
🔧 결론: 고치기 / 직접 고치기(DIY) / 바꾸기
   ↓
🔗 바로 연결
   · 고치기 → 브랜드 서비스센터 (전화 버튼) 또는 근처 수리점 지도
   · 직접 고치기 → 필요한 제품 + 네이버쇼핑·쿠팡 구매 링크 + 방법
   · 바꾸기 → 가전은 폐가전 무상 방문수거 예약
              옷·신발·가방은 기부(아름다운가게·굿윌스토어·옷캔) 또는 근처 의류수거함
```

## 🎯 핵심 기능 (초안)
| 우선순위 | 기능 | 설명 |
|:---:|------|------|
| P0 | 📷🎥 사진·동영상 진단 | 사진 또는 동영상으로 원인 후보 3개 제시 (확정 진단 아님). 동영상은 브라우저에서 장면 4컷 + 소리 그림(스펙트로그램) + 소리 수치로 바꿔 AI에 보냄. 원본 영상은 서버로 보내지 않음 |
| P0 | 💰 비용 비교 | 검수한 수리비 시세표 + 새 제품 가격 범위 비교, 결론 제시 |
| P0 | 🔗 수리처 연결 | AI가 고른 경로에 따라 서비스센터(삼성·LG·애플·다이슨, 전화 버튼)·근처 수리점/수선집/구두 수선 지도로 연결. 바꾸기는 가전 → 폐가전 수거, 옷·신발·가방 → 기부처·의류수거함 |
| P0 | 🧰 자가 수리 제품 안내 | 직접 고칠 수 있으면 필요한 제품(예: 구연산, 보풀 제거기, 지퍼 슬라이더)과 구매 링크 |
| P0 | 🏷️ 제품 알아보기·가격 입력 | AI가 사진에서 브랜드·모델을 알아보고, 선택으로 제품 이름·산 가격을 적으면 그 가격으로 비교 (예: 3만원 운동화에 수선비 2만원 → 바꾸기) |
| P0 | 👵 어르신 모드 | 큰 글씨 기본, 쉬운 말, 큰 전화 버튼 (번호도 글자로 표시) |
| P1 | 📊 관리자 화면 | 진단 수, 카테고리, 결론 비율, 👍/👎 집계 |
| P2 | 🌱 임팩트 리포트 | 고쳐서 줄인 폐기물·탄소 추정 |

## 🚫 하지 않는 것
- 확정 진단·보증 판단 / 감전·화재 위험 DIY 안내
- 결제·예약 (MVP는 링크 연결까지) / 회원가입·GPS 수집 / 사진·동영상 저장

## 📦 산출물 체크리스트
| 산출물 | 위치 | 상태 |
|------|------|:---:|
| 문제 정의서 | `docs/01_problem-definition.md` | 🟡 v0.4 (문서 간 정리·실제 인터뷰 계획) |
| PRD | `docs/02_PRD.md` | 🟡 v0.4 (A/S 연결 순서·라벨 읽기·구매처) |
| 성공 지표 | `docs/03_metrics.md` | 🟡 초안 (North Star·이벤트 설계) |
| 가설 우선순위 | `docs/05_assumptions.md` | 🟡 초안 |
| 경쟁 서비스 분석 | `docs/04_competitor-analysis.md` | 🟡 초안 |
| 실제 근거 모음 (기사·조사·커뮤니티) | `docs/06_evidence.md` | 🟡 초안 |
| 수리점 제휴·지자체 협업 로드맵 (수익 모델) | `docs/07_business-roadmap.md` | 🟡 초안 |
| 기술 설계서 (TDD) | `TDD.md` | 🟡 초안 (MVP 기술 선정·ERD·개발 순서) |
| 수리비 시세·고장 유형 데이터 | `data/` | ⬜ |
| 프롬프트 기록표 | `prompts/prompt-log.md` | ⬜ |
| AI 진단 연결 (Google Gemini, 예비 OpenRouter) | `docs/11_ai-openrouter.md` | ✅ 시험판 실제 동작 확인 (12-22) |
| 동작하는 MVP | `app/` | 🟡 P0 구현 (사진·동영상, 수리처 링크, 데모 모드) |
| 실험 기록표 | `experiments/experiment-log.md` | ⬜ |
| 배포 URL·모니터링 | [배포 사이트](https://hcb22.github.io/ai-productmanager/preview/) | 🟡 시험판 공개 중 |
| 발표 자료 | `docs/presentation/` | ⬜ |

## 📱 모바일 앱
- 지금 바로: 배포 주소를 휴대폰에서 열고 **홈 화면에 추가** (PWA)
- 스토어 출시: [mobile/README.md](mobile/README.md) (Capacitor, 안드로이드·아이폰)

## 🔗 링크
- 🧪 HTML 프로토타입: [prototype/index.html](prototype/index.html)
- 🌐 배포 사이트 (시험판): https://hcb22.github.io/ai-productmanager/preview/
- 🩺 진단 화면 바로 열기: https://hcb22.github.io/ai-productmanager/preview/diagnose/

## ⚠️ 유의사항
- AI 진단 결과는 참고용 추정이며 실제 고장 원인과 다를 수 있습니다. 전기·가스 제품은 반드시 전문가 점검을 받으세요.
- 서비스센터 주소·전화번호, 쇼핑 검색어는 `app/src/data/repair-links.ts`에 있고, 발표 전에 팀이 공식 정보로 다시 확인해야 합니다.
- 수리비·가격은 아직 검수 전 예시값입니다.

## 🧰 참고한 PM 스킬
문서 작성 방법만 참고했고, 내용은 우리 서비스에 맞게 새로 썼어요. 각 문서 맨 위에 어떤 스킬을 썼는지 적어 두었어요.
- [phuryn/pm-skills](https://github.com/phuryn/pm-skills) (MIT): north-star-metric, metrics-dashboard, prioritize-assumptions, market-sizing
- [product-on-purpose/pm-skills](https://github.com/product-on-purpose/pm-skills) (Apache-2.0): measure-instrumentation-spec
- [deanpeters/Product-Manager-Skills](https://github.com/deanpeters/Product-Manager-Skills) (CC BY-NC-SA 4.0): problem-statement
