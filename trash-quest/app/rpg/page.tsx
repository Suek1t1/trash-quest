"use client";

import React, { useState } from "react";
import { loadPlayer, savePlayer } from "@/lib/player";
import {
  isEnhanceMaterialItem,
  markStageCleared,
  StageClearResult,
} from "@/lib/rpg";
import { StageMaster, useGameData } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";
import BattleView from "./battle-view";
import ResultView from "./result-view";
import StageSelect from "./stage-select";

type RpgPhase = "select" | "battle" | "result";

export default function RpgPage() {
  const player = usePlayer();
  const { data: gameData, loading } = useGameData();

  const [phase, setPhase] = useState<RpgPhase>("select");
  const [selectedStage, setSelectedStage] = useState<StageMaster | null>(null);
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0);
  const [clearResult, setClearResult] = useState<StageClearResult | null>(null);

  const stages = gameData?.stages ?? [];

  const handleSelectStage = (stage: StageMaster, index: number) => {
    setSelectedStage(stage);
    setSelectedStageIndex(index);
    setClearResult(null);
    setPhase("battle");
  };

  const handleStageClear = (result: StageClearResult) => {
    markStageCleared(selectedStageIndex);

    const currentPlayer = loadPlayer();
    const nextInventory = { ...currentPlayer.inventory };
    let nextEnhanceMaterials = currentPlayer.enhanceMaterials ?? 0;

    for (const item of result.earned_items) {
      if (isEnhanceMaterialItem(item)) {
        nextEnhanceMaterials += item.quantity;
      } else {
        nextInventory[item.item_id] =
          (nextInventory[item.item_id] ?? 0) + item.quantity;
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
    return (
      <StageSelect
        stages={stages}
        player={player}
        loading={loading}
        onSelectStage={handleSelectStage}
      />
    );
  }

  if (phase === "battle") {
    return (
      <BattleView
        stage={selectedStage}
        stageIndex={selectedStageIndex}
        gameData={gameData}
        onStageClear={handleStageClear}
        onRetreat={() => setPhase("select")}
      />
    );
  }

  if (!clearResult) {
    return (
      <StageSelect
        stages={stages}
        player={player}
        loading={loading}
        onSelectStage={handleSelectStage}
      />
    );
  }

  return (
    <ResultView
      stage={selectedStage}
      result={clearResult}
      onNext={handleNextFromResult}
    />
  );
}