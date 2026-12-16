"use client";
import { useEffect } from "react";

// 서비스 워커 등록 (배포된 https 주소에서만 동작, 개발 중에는 끔)
export default function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
