# HTML 프로토타입

`index.html` 파일 하나로 동작하는 고칠까 버릴까 화면 시안입니다. 서버·API 키 없이 브라우저에서 바로 열 수 있어요.

- 디자인: 미정 (다시 시작 예정). 지금은 기능 확인용 최소 스타일만 있어요
- 큰 글씨가 기본이에요 (어르신 모드). 위쪽 버튼으로 작게 바꿀 수 있어요
- 사진 또는 동영상(30초 이하)을 올리면 동영상은 장면 4컷과 소리 그림(스펙트로그램), 소리 수치를 보여 줘요
- 진단: 증상 키워드로 고장 유형 30개 중에서 고르는 데모 (실제 AI 진단은 `app/` Next.js 버전)
- 결과: 서비스센터 전화·사이트, 근처 수리점 지도, 자가 수리 제품 쇼핑 링크, 폐가전 수거 예약으로 연결
- ⚠️ 수리비·가격·연결 정보는 검수 전 예시값

## 다시 만들기
`index.html`은 `app/src`의 데이터와 분석 코드를 묶어서 만듭니다. app 쪽을 고친 뒤에는 다시 빌드해 주세요.
```bash
node prototype/build.mjs   # esbuild로 prototype/src + app/src → prototype/index.html
```

GitHub Pages를 켜면 `https://hcb22.github.io/ai-productmanager/prototype/` 에서 볼 수 있어요.
