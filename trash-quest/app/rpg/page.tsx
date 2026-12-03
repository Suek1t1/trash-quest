"use client";

import React, { useState } from "react";
import { Difficulty, StageMaster } from "@/lib/data/stages";
import { StageClearResult } from "@/lib/rpg";
import StageSelect from "./stage-select";

type RpgPhase = "select" | "battle" | "result";

export default function RpgPage() {
  const [phase, setPhase] = useState<RpgPhase>("select");
  const [selectedStage, setSelectedStage] = useState<StageMaster | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<Difficulty>("normal");
  const [clearResult, setClearResult] = useState<StageClearResult | null>(null);

  const handleSelectStage = (stage: StageMaster, difficulty: Difficulty) => {
    setSelectedStage(stage);
    setSelectedDifficulty(difficulty);
    setPhase("battle");
  };

  if (phase === "select" || !selectedStage) {
    return (
      <StageSelect
        initialDifficulty={selectedDifficulty}
        onSelectStage={handleSelectStage}
      />
    );
  }

  if (phase === "battle") {
    return (
      <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-amber-300 font-bold text-lg">
          ステージ {selectedStage.stage_id}：{selectedStage.name}（
          {selectedDifficulty.toUpperCase()}）
        </p>
        <p className="text-sm text-slate-400">
          次の Step 3 で戦闘画面（`battle-view.tsx`）を実装します。
        </p>
        <button
          type="button"
          onClick={() => setPhase("select")}
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm cursor-pointer"
        >
          ステージ選択へ戻る
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col items-center justify-center gap-4 p-6">
      <p className="text-emerald-300 font-bold text-lg">
        クリアリザルト：{clearResult?.stage.name ?? selectedStage.name}
      </p>
      <button
        type="button"
        onClick={() => {
          setClearResult(null);
          setPhase("select");
        }}
        className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
      >
        ステージ選択へ戻る
      </button>
    </div>
  );
}