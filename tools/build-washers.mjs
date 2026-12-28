// 공단 제품정보 파일의 세탁기 CSV 두 개 → preview/diagnose/washers.json
// 자료: 한국에너지공단_에너지소비효율등급제도 기기부문 제품정보 (https://www.data.go.kr/data/15083315/fileData.do, 연 1회, 이용허락범위 제한 없음)
// 실행: node tools/build-washers.mjs <자료 날짜 YYYY-MM-DD> <전기세탁기(일반).csv> <전기세탁기(드럼).csv> [저장할 파일]
// CSV의 "최대소비전력량"은 제품이 쓰는 양이 아니라 기준값(여러 제품이 같은 값)이라 쓰지 않아요.
// 실제 사용량은 "회당 이산화탄소 배출량(g)" ÷ 0.425 로 구해요. 12-28에 공단 사이트의 1회 소비전력량과 85개 모델을 맞춰 보니 모두 반올림 차이 안에서 같았어요.
import fs from "node:fs";
const [date, general, drum, out = "preview/diagnose/washers.json"] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !general || !drum) throw new Error("사용법: node tools/build-washers.mjs 날짜 일반.csv 드럼.csv");
const HEAD = "신청번호,품목명,모델명,등급,최대소비전력량,용량,회당 이산화탄소 배출량,연간에너지비용";
function read(file) {
  const raw = fs.readFileSync(file);
  let text; try { text = new TextDecoder("utf-8", { fatal: true }).decode(raw); } catch { text = new TextDecoder("euc-kr").decode(raw); }
  const [head, ...lines] = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (head.trim() !== HEAD) throw new Error(`${file}: 항목이 바뀌었어요 → ${head}`);
  const by = new Map();
  for (const r of lines.map((l) => l.split(",")).sort((a, b) => a[0] - b[0])) {
    const co2 = Number(r[6]), kg = Number(r[5]), model = (r[2] ?? "").trim();
    if (r.length !== 8 || !model || !(co2 > 0) || !(kg > 0)) { console.error("건너뜀:", r.join(",")); continue; }
    by.set(model.toUpperCase().replace(/\s+/g, ""), [model, kg, Math.round(co2 / 0.425), /^[1-5]$/.test(r[3]) ? Number(r[3]) : 0]); // 같은 모델은 나중에 신고한 값
  }
  return [...by.values()];
}
const data = { date, general: read(general), drum: read(drum) };
fs.writeFileSync(out, JSON.stringify(data).replace(/\],\[/g, "],\n[") + "\n");
console.log(`일반 ${data.general.length}개, 드럼 ${data.drum.length}개 → ${out}`);
