// preview/diagnose/app.js(데이터·규칙 묶음)를 app/src에서 다시 만들고, index.html의 ?v= 표시를 내용에 맞게 바꿔요.
// app/src의 데이터·규칙이나 preview/diagnose/*.js를 고친 뒤 실행: node tools/build-preview.mjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url)), dir = `${root}preview/diagnose/`;
const app = execFileSync("npx", ["-y", "esbuild@0.25", `${root}preview/src/entry.ts`, "--bundle", "--format=iife", "--global-name=FX", "--target=es2020"], { encoding: "utf8", cwd: root });
writeFileSync(`${dir}app.js`, app.trimEnd() + "\n");
const html = readFileSync(`${dir}index.html`, "utf8").replace(/src="([a-z-]+\.js)\?v=[0-9a-f]+"/g, (_, f) =>
  `src="${f}?v=${createHash("sha256").update(readFileSync(dir + f)).digest("hex").slice(0, 8)}"`);
writeFileSync(`${dir}index.html`, html);
console.log("built preview/diagnose/app.js", app.length);
