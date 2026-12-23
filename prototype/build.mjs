// 사용법: (저장소 루트에서) npx -y esbuild@0.25 --version 으로 esbuild 준비 후  node prototype/build.mjs
// app/src의 데이터·로직을 묶어 prototype/index.html 한 파일로 만듭니다.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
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
// XSS 방어(CSP): 여기서 만든 스크립트(해시가 같은 것)만 실행하고, 바깥으로는 아무것도 보내지 못하게 함
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
const csp = `default-src 'none'; script-src ${hashes.join(" ")}; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; base-uri 'none'; form-action 'none'`;
const out = html.replace("<!--CSP-->", () => `<meta http-equiv="Content-Security-Policy" content="${csp}">`);
writeFileSync(join(dir, "index.html"), out);
console.log("prototype/index.html", out.length, "bytes");
