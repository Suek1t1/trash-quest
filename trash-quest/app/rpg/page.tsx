"use client";

import React, { useState } from "react";
import { StageMaster } from "@/lib/data/stages";
import { loadPlayer, savePlayer } from "@/lib/player";
import {
  isEnhanceMaterialItem,
  markStageCleared,
  StageClearResult,
} from "@/lib/rpg";
import BattleView from "./battle-view";
import ResultView from "./result-view";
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

    const currentPlayer = loadPlayer();
    const nextInventory = { ...currentPlayer.inventory };
    let nextEnhanceMaterials = currentPlayer.enhanceMaterials ?? 0;

    for (const item of result.earned_items) {
      if (isEnhanceMaterialItem(item)) {
        nextEnhanceMaterials += item.quantity;
      } else if (item.item_id in nextInventory) {
        const itemKey = item.item_id as keyof typeof nextInventory;
        nextInventory[itemKey] = (nextInventory[itemKey] ?? 0) + item.quantity;
      }
    }

    savePlayer({
      ...currentPlayer,
      gold: currentPlayer.gold + result.earned_gold,
      enhanceMaterials: nextEnhanceMaterials,
      inventory: nextInventory,
    });

    setClearResult(result);
    setPhase("result");
  };

  const handleNextFromResult = () => {
    setClearResult(null);
    setPhase("select");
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

  if (!clearResult) {
    return <StageSelect onSelectStage={handleSelectStage} />;
  }

  return (
    <ResultView
      stage={selectedStage}
      result={clearResult}
      onNext={handleNextFromResult}
    />
  );
}