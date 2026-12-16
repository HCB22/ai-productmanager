import type { CapacitorConfig } from "@capacitor/cli";

// 앱은 배포된 웹앱 주소를 불러와요 (진단 API가 서버에 있어서).
// APP_URL에 Vercel 배포 주소를 넣고 `npx cap sync`를 실행하세요. 예: APP_URL=https://fix-or-toss.vercel.app npx cap sync
const url = process.env.APP_URL;

const config: CapacitorConfig = {
  appId: "kr.fixortoss.app", // ⚠️ 스토어에 올린 뒤에는 바꿀 수 없어요. 팀 도메인에 맞게 먼저 정하세요
  appName: "고칠까 버릴까",
  webDir: "www", // APP_URL이 없거나 인터넷이 안 될 때 보이는 안내 화면
  server: url ? { url, cleartext: false } : undefined,
  android: { allowMixedContent: false },
  ios: { contentInset: "automatic" },
};

export default config;
