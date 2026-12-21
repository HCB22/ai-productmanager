#!/bin/sh
# app/src의 고장 목록·안전 규칙에서 필요한 것만 _shared.js로 뽑아요. Edge Function은 저장소의 다른 폴더를 못 읽어서예요.
# app/src/data/faults.ts를 바꾼 뒤에는 이걸 다시 실행하고 함수를 다시 배포하세요. (Node 22.6 이상)
set -e
cd "$(dirname "$0")"
node --experimental-strip-types --no-warnings gen.mjs
