"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { STAGES, StageMaster } from "@/lib/data/stages";
import { getRpgProgress, isStageUnlocked } from "@/lib/rpg";

interface StageSelectProps {
  playerGold?: number;
  enhanceMaterials?: number;
  onSelectStage: (stage: StageMaster) => void;
}

export default function StageSelect({
  playerGold = 0,
  enhanceMaterials = 0,
  onSelectStage,
}: StageSelectProps) {
  const progress = useMemo(() => getRpgProgress(), []);

  return (
    <div className="relative h-screen w-full bg-[#1a140e] text-[#f5ebd6] select-none overflow-hidden">
      {/* 上部オーバーレイヘッダー（背景画像の上に透過して重なる） */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 h-16 px-5 bg-gradient-to-b from-black/35 via-black/10 to-transparent flex items-center justify-between gap-4 z-20">
        <div className="pointer-events-auto flex items-center gap-3.5">
          <Link
            href="/home"
            className="px-3.5 py-1.5 rounded-md bg-gradient-to-b from-[#3b2d1d]/90 to-[#241b11]/90 hover:from-[#4d3b26] hover:to-[#2f2316] border border-[#d4a853]/80 text-[#f7e7c1] text-sm font-bold tracking-wide shadow-[0_4px_12px_rgba(0,0,0,0.65)] transition-all"
          >
            ◀ ホーム
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rotate-45 bg-[#e5b85c] shadow-[0_0_8px_#e5b85c]" />
            <h1 className="text-base sm:text-lg font-extrabold tracking-widest text-[#fff6df] [text-shadow:0_2px_4px_rgba(0,0,0,1),0_0_12px_rgba(0,0,0,0.95),0_4px_16px_rgba(0,0,0,0.9)]">
              メインストーリークエスト
            </h1>
            <span className="inline-block w-2 h-2 rotate-45 bg-[#e5b85c] shadow-[0_0_8px_#e5b85c]" />
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5 text-sm">
          <div className="px-3 py-1 rounded-md bg-[#18120c]/80 border border-[#b98c3e]/70 flex items-center gap-1.5 shadow-[0_4px_10px_rgba(0,0,0,0.6)]">
            <span className="text-[#f3c65f] font-extrabold">G</span>
            <span className="font-bold text-[#faefd6]">
              {playerGold.toLocaleString()}
            </span>
          </div>
          <div className="px-3 py-1 rounded-md bg-[#18120c]/80 border border-[#b98c3e]/70 flex items-center gap-1.5 shadow-[0_4px_10px_rgba(0,0,0,0.6)]">
            <span className="text-[#7dd3fc] font-extrabold">素材</span>
            <span className="font-bold text-[#faefd6]">
              {enhanceMaterials.toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* スクロールエリア（画面いっぱいに広がり、背景画像とステージ枠が一緒にスクロール） */}
      <main className="h-full w-full overflow-y-auto">
        <div
          className="w-full min-h-[140vh] bg-top bg-no-repeat flex flex-col items-center pt-20 pb-12 px-6"
          style={{
            backgroundImage: "url('/img/background-stage-select.png')",
            backgroundSize: "100% auto",
          }}
        >
          <div className="w-full max-w-3xl flex flex-col gap-5">
            {STAGES.map((stage, idx) => {
              const unlocked = isStageUnlocked(idx, progress);
              const cleared = progress.clearedStageIds.includes(stage.stage_id);

              return (
                <div
                  key={stage.stage_id}
                  className={`relative w-full rounded-lg px-6 py-4 transition-all flex items-center justify-between gap-4 ${
                    unlocked
                      ? "bg-gradient-to-r from-[#241911]/92 via-[#2f2116]/90 to-[#241911]/92 border-2 border-[#d4a64a] shadow-[0_8px_24px_rgba(0,0,0,0.55),inset_0_0_0_1px_rgba(255,225,150,0.22)] hover:border-[#f3ca6b] hover:shadow-[0_10px_28px_rgba(212,166,74,0.25)]"
                      : "bg-gradient-to-r from-[#2b241d]/85 via-[#382f26]/82 to-[#2b241d]/85 border-2 border-[#7c6a53]/65 shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
                  }`}
                >
                  {/* 四隅の小さな金鋲アクセント */}
                  <span
                    className={`w-2 h-2 rotate-45 shrink-0 ${
                      unlocked ? "bg-[#e7be62]" : "bg-[#8c7a62]/70"
                    }`}
                  />

                  {/* 左側：ステージ番号とステージ名 */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <span
                      className={`px-2.5 py-0.5 rounded border text-base sm:text-lg font-black tracking-wider shrink-0 ${
                        unlocked
                          ? "bg-[#150e09]/85 border-[#c99b42]/70 text-[#f7cf6c]"
                          : "bg-[#1f1a15]/70 border-[#6e5e49]/50 text-[#a89984]"
                      }`}
                    >
                      {stage.stage_id}
                    </span>

                    <span
                      className={`text-base sm:text-lg font-extrabold tracking-wide truncate drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] ${
                        unlocked ? "text-[#fdf3dc]" : "text-[#c4b7a3]"
                      }`}
                    >
                      {unlocked ? stage.name : "？？？"}
                    </span>

                    {cleared && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded border border-emerald-400/60 bg-emerald-950/80 text-emerald-300 font-bold tracking-wider shrink-0">
                        CLEAR
                      </span>
                    )}
                  </div>

                  {/* 右側：RPG風「挑戦」／「未開放」ボタン */}
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectStage(stage)}
                    className={`px-7 py-2.5 rounded-md font-extrabold text-sm tracking-widest border-2 transition-all shrink-0 ${
                      unlocked
                        ? "bg-gradient-to-b from-[#f5c85c] via-[#df9e28] to-[#b57310] hover:from-[#ffe082] hover:via-[#eba934] hover:to-[#c88216] border-[#ffe396] text-[#1d1206] shadow-[0_4px_12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.6)] active:translate-y-0.5 cursor-pointer"
                        : "bg-gradient-to-b from-[#3a332b] to-[#26211c] border-[#665948]/70 text-[#9c8e7b] cursor-not-allowed"
                    }`}
                  >
                    {unlocked ? "挑戦" : "未開放"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}