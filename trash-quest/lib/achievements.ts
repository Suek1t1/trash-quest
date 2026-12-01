import { CHARACTER_IDS } from "./data/characters.ts";
import type { PlayerState } from "./player.ts";

export type AchievementReward = {
  gold: number;
  enhanceMaterials: number;
  playerExp: number;
};

export type AchievementDefinition = {
  id: string;
  category: "育成" | "掃除" | "冒険" | "ガチャ";
  title: string;
  description: string;
  target: number;
  reward: AchievementReward;
  getCurrent: (player: PlayerState) => number;
};

export type AchievementStatus = AchievementDefinition & {
  current: number;
  isCompleted: boolean;
  isClaimed: boolean;
};

function countCharactersAtLeastLevel(player: PlayerState, minLevel: number): number {
  return CHARACTER_IDS.filter((id) => {
    const owned = (player.characterCounts?.[id] ?? 0) > 0;
    const lv = player.characterProgress?.[id]?.level ?? 1;
    return owned && lv >= minLevel;
  }).length;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // 掃除系実績
  {
    id: "clean_first",
    category: "掃除",
    title: "はじめてのお掃除",
    description: "トラッシュクエストを1回クリアする",
    target: 1,
    reward: { gold: 300, enhanceMaterials: 3, playerExp: 50 },
    getCurrent: (p) => p.stats.totalCleanups,
  },
  {
    id: "clean_5",
    category: "掃除",
    title: "お掃除習慣",
    description: "トラッシュクエストを累計5回クリアする",
    target: 5,
    reward: { gold: 1000, enhanceMaterials: 10, playerExp: 150 },
    getCurrent: (p) => p.stats.totalCleanups,
  },
  {
    id: "trash_100",
    category: "掃除",
    title: "魔物バスター",
    description: "累計100体の部屋の魔物（ゴミ）を回収する",
    target: 100,
    reward: { gold: 1500, enhanceMaterials: 15, playerExp: 200 },
    getCurrent: (p) => p.stats.totalTrashCollected,
  },

  // 育成系実績
  {
    id: "char_lv10_1",
    category: "育成",
    title: "一人前の冒険者",
    description: "Lv10以上に達したキャラクターを1体育成する",
    target: 1,
    reward: { gold: 500, enhanceMaterials: 5, playerExp: 100 },
    getCurrent: (p) => countCharactersAtLeastLevel(p, 10),
  },
  {
    id: "char_lv50_3",
    category: "育成",
    title: "精鋭パーティー",
    description: "Lv50以上に達したキャラクターを3体育成する",
    target: 3,
    reward: { gold: 1500, enhanceMaterials: 15, playerExp: 300 },
    getCurrent: (p) => countCharactersAtLeastLevel(p, 50),
  },
  {
    id: "char_lv100_5",
    category: "育成",
    title: "伝説の英雄団",
    description: "Lv100に達したキャラクターを5体育成する",
    target: 5,
    reward: { gold: 3000, enhanceMaterials: 30, playerExp: 500 },
    getCurrent: (p) => countCharactersAtLeastLevel(p, 100),
  },

  // ガチャ・仲間集め系実績
  {
    id: "owned_3",
    category: "ガチャ",
    title: "仲間との出会い",
    description: "キャラクターを3種類仲間にする",
    target: 3,
    reward: { gold: 600, enhanceMaterials: 5, playerExp: 100 },
    getCurrent: (p) => p.ownedCharacterIds.length,
  },
  {
    id: "gacha_10",
    category: "ガチャ",
    title: "召喚士",
    description: "ガチャを累計10回引く",
    target: 10,
    reward: { gold: 1000, enhanceMaterials: 10, playerExp: 150 },
    getCurrent: (p) => p.stats.totalGachaPulls,
  },

  // 冒険系実績
  {
    id: "floor_3",
    category: "冒険",
    title: "ダンジョン探索者",
    description: "ダンジョン第3階層に到達する",
    target: 3,
    reward: { gold: 800, enhanceMaterials: 8, playerExp: 120 },
    getCurrent: (p) => p.highestFloor,
  },
  {
    id: "floor_5",
    category: "冒険",
    title: "深淵の踏破者",
    description: "ダンジョン第5階層に到達する",
    target: 5,
    reward: { gold: 2500, enhanceMaterials: 25, playerExp: 400 },
    getCurrent: (p) => p.highestFloor,
  },
];

/**
 * プレイヤーの現在状態から全実績の達成状況・受取状況を算出する
 */
export function evaluateAchievements(player: PlayerState): AchievementStatus[] {
  const claimedSet = new Set(player.claimedAchievementIds ?? []);

  return ACHIEVEMENTS.map((def) => {
    const rawCurrent = def.getCurrent(player);
    const current = Math.min(rawCurrent, def.target);
    const isCompleted = rawCurrent >= def.target;
    const isClaimed = claimedSet.has(def.id);

    return {
      ...def,
      current,
      isCompleted,
      isClaimed,
    };
  });
}
