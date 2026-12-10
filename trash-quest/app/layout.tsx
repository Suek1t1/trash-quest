"use client";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { useEffect, useState } from "react";
import { PLAYER_SAVE_ERROR_EVENT } from "@/lib/player";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TRASH QUEST",
  description: "散らかった部屋を、冒険に。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

// 保存エラーバナー
export function SaveErrorBanner() {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<Error>).detail;
      setErrorMsg(
        detail?.message ?? "データの保存に失敗しました。通信状況を確認してください。",
      );
    };
    window.addEventListener(PLAYER_SAVE_ERROR_EVENT, handler);
    return () => window.removeEventListener(PLAYER_SAVE_ERROR_EVENT, handler);
  }, []);

  if (!errorMsg) return null;

  return (
    <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[9999] bg-rose-950/95 border border-rose-400 text-rose-100 text-xs font-bold px-4 py-2 rounded-lg shadow-xl flex items-center gap-3">
      <span>⚠️ {errorMsg}</span>
      <button
        type="button"
        onClick={() => setErrorMsg(null)}
        className="underline text-rose-200 cursor-pointer"
      >
        閉じる
      </button>
    </div>
  );
}