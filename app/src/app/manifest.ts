import type { MetadataRoute } from "next";

// 홈 화면에 설치되는 앱(PWA) 정보. 아이콘은 임시 (디자인 확정 후 교체)
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "고칠까 버릴까",
    short_name: "고칠까",
    description: "고장 난 물건을 사진이나 동영상으로 찍으면 고칠지 바꿀지 알려 주고 맡길 곳까지 이어 드려요.",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["utilities", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
