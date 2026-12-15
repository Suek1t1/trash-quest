"use client";

import { useEffect, useState } from "react";
import {
  INITIAL_PLAYER,
  loadPlayer,
  PLAYER_UPDATED_EVENT,
  syncPlayerFromDb,
  type PlayerState,
} from "./player";

export function usePlayer(): PlayerState {
  const [player, setPlayer] = useState<PlayerState>(INITIAL_PLAYER);

  useEffect(() => {
    setPlayer(loadPlayer());

    const handleUpdate = () => {
      setPlayer(loadPlayer());
    };

    window.addEventListener(PLAYER_UPDATED_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    void syncPlayerFromDb().catch((error) => {
      console.error("[usePlayer] プレイヤーの読み込みに失敗しました:", error);
    });
    return () => {
      window.removeEventListener(PLAYER_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  return player;
}
