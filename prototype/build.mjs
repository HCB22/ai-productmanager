// 사용법: (저장소 루트에서) npx -y esbuild@0.25 --version 으로 esbuild 준비 후  node prototype/build.mjs
// app/src의 데이터·로직을 묶어 prototype/index.html 한 파일로 만듭니다.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const bundle = execFileSync("npx", ["-y", "esbuild@0.25", join(dir, "src/entry.ts"), "--bundle", "--format=iife", "--global-name=FX", "--target=es2020"], { encoding: "utf8" });
const css = readFileSync(join(dir, "../app/src/app/globals.css"), "utf8");
const ui = readFileSync(join(dir, "src/ui.js"), "utf8");
const html = readFileSync(join(dir, "src/template.html"), "utf8")
  .replace("/*CSS*/", () => css + ".spec { max-width: 100%; }\n")
  .replace("/*BUNDLE*/", () => bundle)
  .replace("/*UI*/", () => ui);
writeFileSync(join(dir, "index.html"), html);
console.log("prototype/index.html", html.length, "bytes");
