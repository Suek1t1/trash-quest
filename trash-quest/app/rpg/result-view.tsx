"use client";

import React, { useMemo } from "react";
import {
  DamageRecord,
  isEnhanceMaterialItem,
  StageClearResult,
} from "@/lib/rpg";
import { StageMaster } from "@/lib/use-game-data";

interface ResultViewProps {
  stage: StageMaster;
  result: StageClearResult;
  onNext: () => void;
}

interface RewardEntry {
  id: string;
  label: string;
  quantity: number;
  tone: "gold" | "material" | "item";
}

export default function ResultView({ stage, result, onNext }: ResultViewProps) {
  // damage_ranking は与ダメージ降順ソート済み（先頭がMVP）
  const mvpRecord = useMemo<DamageRecord | null>(() => {
    return result.damage_ranking[0] ?? null;
  }, [result.damage_ranking]);

  const rewards = useMemo<RewardEntry[]>(() => {
    const list: RewardEntry[] = [
      {
        id: "gold",
        label: "獲得ゴールド",
        quantity: result.earned_gold,
        tone: "gold",
      },
    ];

    result.earned_items.forEach((item, idx) => {
      const isMaterial = isEnhanceMaterialItem(item);
      list.push({
        id: `${item.item_id}-${idx}`,
        label: item.name,
        quantity: item.quantity,
        tone: isMaterial ? "material" : "item",
      });
    });

    return list;
  }, [result]);

  return (
    <div className="relative h-screen w-full overflow-hidden select-none bg-gradient-to-br from-[#140e24] via-[#1c1330] to-[#0d0a17] text-white flex flex-col">
      {/* 背景グロー */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 50%, rgba(245, 194, 73, 0.3), transparent 45%), radial-gradient(circle at 75% 30%, rgba(168, 85, 247, 0.28), transparent 50%)",
        }}
      />

      {/* 上部ヘッダー */}
      <header className="relative z-10 shrink-0 flex items-center justify-between gap-4 px-5 sm:px-8 py-2.5 border-b border-amber-400/25">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="text-xl sm:text-3xl font-black tracking-wider whitespace-nowrap text-transparent bg-clip-text bg-gradient-to-r from-[#ffe599] via-[#f5c249] to-[#d98a1c] drop-shadow-[0_2px_10px_rgba(245,194,73,0.35)]">
            QUEST CLEAR
          </h1>
          <span className="text-xs sm:text-sm font-bold text-amber-200/85 truncate">
            {stage.stage_id} — {stage.name}
          </span>
        </div>

        <span className="shrink-0 px-3 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/40 text-[11px] font-extrabold tracking-widest text-amber-200">
          RESULT
        </span>
      </header>

      {/* メイン領域：横並び（左 1/3：MVP立ち絵 / 右 2/3：獲得報酬） */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-row">
        {/* 左側（1/3）：MVPキャラ立ち絵＆セリフ吹き出し */}
        <section className="w-1/3 shrink-0 flex flex-col items-center justify-between px-4 sm:px-6 py-3 border-r border-amber-400/20">
          <div className="self-start flex items-center gap-2 shrink-0">
            <span className="px-2 py-0.5 rounded bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-[10px] sm:text-xs font-black tracking-wider shadow">
              ★ MVP
            </span>
            {mvpRecord && (
              <span className="text-[11px] sm:text-xs font-bold text-amber-200/90 tabular-nums">
                与ダメ {mvpRecord.total_damage}
              </span>
            )}
          </div>

          <div className="relative flex-1 min-h-0 w-full flex items-end justify-center my-1">
            {mvpRecord ? (
              <img
                src={mvpRecord.image_url}
                alt={mvpRecord.name}
                style={{ imageRendering: "pixelated" }}
                className="max-h-full max-w-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.85)]"
              />
            ) : (
              <div className="self-center text-xs text-slate-400">
                MVPデータなし
              </div>
            )}
          </div>

          <div className="shrink-0 w-full rounded-xl bg-[#221836]/95 border-2 border-[#d4a64a] px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.7)]">
            <div className="text-[11px] sm:text-xs font-black tracking-wider text-amber-300 mb-0.5 truncate">
              ✦ {mvpRecord?.name ?? "パーティ"}
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#fff5dc] leading-snug">
              「やったね！この調子で次も突破しよう！」
            </p>
          </div>
        </section>

        {/* 右側（2/3）：獲得報酬 */}
        <section className="w-2/3 flex-1 min-h-0 flex flex-col justify-between px-5 sm:px-8 py-4">
          <div className="min-h-0 flex-1 flex flex-col">
            <div className="flex items-center gap-3 mb-3 shrink-0">
              <h2 className="text-base sm:text-xl font-black tracking-widest text-[#ffe8ad] whitespace-nowrap">
                獲得報酬
              </h2>
              <div className="h-[2px] flex-1 bg-gradient-to-r from-[#d4a64a]/80 to-transparent" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 overflow-y-auto pr-1">
              {rewards.map((rew) => {
                const badgeStyle =
                  rew.tone === "gold"
                    ? "bg-amber-500/20 border-amber-400/60 text-amber-200"
                    : rew.tone === "material"
                    ? "bg-purple-500/20 border-purple-400/60 text-purple-200"
                    : "bg-sky-500/20 border-sky-400/60 text-sky-200";

                const typeLabel =
                  rew.tone === "gold"
                    ? "GOLD"
                    : rew.tone === "material"
                    ? "MATERIAL"
                    : "ITEM";

                return (
                  <div
                    key={rew.id}
                    className="rounded-xl bg-[#1d152e]/90 border-2 border-[#b68938]/75 px-3.5 py-3 flex items-center justify-between gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
                  >
                    <div className="min-w-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[10px] font-black tracking-wider mb-1 ${badgeStyle}`}
                      >
                        {typeLabel}
                      </span>
                      <p className="text-xs sm:text-sm font-black text-[#fff3d1] truncate">
                        {rew.label}
                      </p>
                    </div>

                    <span className="text-base sm:text-xl font-black text-amber-300 tabular-nums shrink-0">
                      +{rew.quantity}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onNext}
              className="px-7 py-2.5 rounded-xl bg-gradient-to-b from-[#f5c85c] via-[#df9e28] to-[#b57310] hover:from-[#ffe082] hover:via-[#eba934] hover:to-[#c88216] border-2 border-[#ffe396] text-[#1d1206] text-sm sm:text-base font-black tracking-wider shadow-[0_8px_20px_rgba(0,0,0,0.75)] cursor-pointer transition-transform active:scale-95"
            >
              次へ
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}