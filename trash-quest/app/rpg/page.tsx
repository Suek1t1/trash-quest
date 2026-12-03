"use client";

import React, { useState } from "react";
import { StageMaster } from "@/lib/data/stages";
import { markStageCleared, StageClearResult } from "@/lib/rpg";
import BattleView from "./battle-view";
import StageSelect from "./stage-select";

type RpgPhase = "select" | "battle" | "result";

export default function RpgPage() {
  const [phase, setPhase] = useState<RpgPhase>("select");
  const [selectedStage, setSelectedStage] = useState<StageMaster | null>(null);
  const [clearResult, setClearResult] = useState<StageClearResult | null>(null);

  const handleSelectStage = (stage: StageMaster) => {
    setSelectedStage(stage);
    setClearResult(null);
    setPhase("battle");
  };

  const handleStageClear = (result: StageClearResult) => {
    markStageCleared(result.stage.stage_id);
    setClearResult(result);
    setPhase("result");
  };

  if (phase === "select" || !selectedStage) {
    return <StageSelect onSelectStage={handleSelectStage} />;
  }

  if (phase === "battle") {
    return (
      <BattleView
        stage={selectedStage}
        onStageClear={handleStageClear}
        onRetreat={() => setPhase("select")}
      />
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