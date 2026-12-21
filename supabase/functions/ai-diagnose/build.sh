#!/bin/sh
# app/src의 데이터·규칙을 하나의 파일(_shared.js)로 묶어요. Edge Function은 저장소의 다른 폴더를 못 읽어서예요.
set -e
cd "$(dirname "$0")"
npx -y esbuild@0.25 shared.ts --bundle --format=esm --target=es2022 --log-level=warning \
  --banner:js="// 자동 생성 파일: build.sh로 만들어요. 직접 고치지 마세요." > _shared.js
echo "built _shared.js"
