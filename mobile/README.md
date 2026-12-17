# 📱 모바일 앱 (안드로이드·아이폰)

고칠까 버릴까를 휴대폰 앱으로 내는 방법은 두 가지예요.

| 방법 | 무엇 | 비용·기간 | 추천 |
|------|------|------|:-:|
| ① 홈 화면에 설치 (PWA) | 배포한 웹 주소를 열고 "홈 화면에 추가" → 앱처럼 아이콘으로 실행 | 무료, 배포 즉시 | ⭐ 수업 시연·사용자 테스트 |
| ② 스토어 출시 (이 폴더) | Capacitor로 웹앱을 감싼 진짜 앱 → Google Play·App Store | 개발자 계정 비용, 심사 며칠 | 정식 출시 |

## ① 홈 화면에 설치 (PWA) — 이미 준비됨
`app/`에 앱 이름·아이콘(`src/app/manifest.ts`, `public/icons/`), 오프라인 안내 화면(`public/offline.html`), 서비스 워커(`public/sw.js`)를 넣었어요.
1. `app/`을 Vercel에 배포 (https 주소 필요)
2. 휴대폰으로 주소 열기
   - 안드로이드 크롬: 메뉴 ⋮ → **앱 설치** 또는 **홈 화면에 추가**
   - 아이폰 사파리: 공유 버튼 → **홈 화면에 추가**
3. 아이콘을 누르면 주소창 없이 앱처럼 열려요

## ② 스토어 출시 (Capacitor)
이 폴더의 `android/`, `ios/`는 **배포된 웹앱 주소를 불러오는 앱 껍데기**예요. 진단 API가 서버(Vercel)에 있어서 화면을 앱 안에 넣지 않고 주소를 불러와요. 웹을 고치면 앱도 바로 바뀌어요(스토어 재심사 없이).

### 준비물
- Node.js **24 이상** (Capacitor 9 요구사항)
- 안드로이드: [Android Studio](https://developer.android.com/studio)
- 아이폰: **Mac** + Xcode (윈도우에서는 아이폰 앱을 빌드할 수 없어요)

### 빌드
```bash
cd mobile
npm install
APP_URL=https://<배포한-주소> npx cap sync     # 윈도우 PowerShell: $env:APP_URL="https://..."; npx cap sync
(iOS의 `CapApp-SPM/symlinks/` 폴더는 `cap sync`가 다시 만들어요. 깨진 링크가 GitHub Pages 배포를 막아서 커밋하지 않아요.)
npx cap open android     # Android Studio에서 ▶ 실행 → Build > Generate Signed App Bundle (.aab)
npx cap open ios         # Xcode에서 ▶ 실행 → Product > Archive
```
아이콘·시작 화면을 바꾸려면 `assets/`의 그림을 바꾸고 `npx capacitor-assets generate` (지금은 임시 아이콘).

### 앱에 넣어 둔 것
- 카메라·마이크 권한 (사진·소리 나는 동영상 찍기), 권한 안내 문구 한국어
- 서비스센터 **전화 버튼**과 지도·쇼핑 링크가 휴대폰 전화·지도 앱으로 열리게 설정
- 인터넷이 끊기면 "인터넷 연결이 필요해요" 안내 화면
- 앱 ID `kr.fixortoss.app` (⚠️ 스토어에 한 번 올리면 못 바꿔요. 먼저 확정하세요)

## 🙋 직접 하셔야 할 일 (제가 대신 할 수 없는 것)
| # | 할 일 | 비용 | 비고 |
|:-:|------|------|------|
| 1 | `app/`을 **Vercel에 배포**하고 환경 변수 `ANTHROPIC_API_KEY` 넣기 | 무료 플랜 가능 (API 사용료 별도) | 없으면 데모 모드로 동작 |
| 2 | 앱 ID·앱 이름 확정 | | `capacitor.config.ts` |
| 3 | **Google Play 개발자 계정** | 1회 25달러 | 새 개인 계정은 출시 전 테스터 12명이 14일 동안 비공개 테스트해야 해요 |
| 4 | **Apple Developer Program** | 연 99달러 | Mac 필요 |
| 5 | **개인정보처리방침** 웹페이지 | | 두 스토어 모두 필수. 사진·동영상 미저장, 로그 항목을 적으면 돼요 |
| 6 | 스토어 스크린샷·설명·연령 등급·데이터 보안 양식 작성 | | |

### ⚠️ 알아 두실 점
- **애플 심사**는 "웹사이트를 감싸기만 한 앱"을 거절하는 경우가 있어요(가이드라인 4.2). 카메라·전화 연결처럼 앱다운 기능이 있지만, 거절되면 푸시 알림·사진 바로 찍기 같은 네이티브 기능을 더 넣어야 할 수 있어요.
- 이 폴더의 안드로이드·아이폰 프로젝트는 생성만 했고, 이 작업 환경에 Android SDK·Mac이 없어서 **실제 빌드는 아직 못 해 봤어요.** 처음 빌드할 때 오류가 나면 알려 주세요.
