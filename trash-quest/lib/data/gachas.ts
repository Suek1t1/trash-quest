import type { CharacterId } from "./characters.ts";

export type GachaPoolEntry = {
  characterId: CharacterId;
  weight: number; // 排出確率の重み（合計に対する割合で計算）
  isPickup?: boolean;
};

export type GachaDefinition = {
  id: string;
  title: string;
  subtitle: string;
  endDate: string; // 例: "12/31 23:59まで"
  singleCost: number;
  multiCost: number; // 10連の消費ゴールド
  bannerGradient: string;
  accentColor: string;
  featuredCharacterIds: CharacterId[];
  pool: GachaPoolEntry[];
};

export const GACHAS: GachaDefinition[] = [
  {
    id: "hero-festival",
    title: "リリース記念！英雄祭",
    subtitle: "強力な仲間たちが集結！今すぐパーティを強化しよう！",
    endDate: "12/31 23:59まで",
    singleCost: 300,
    multiCost: 2700, // 10連は1回分お得
    bannerGradient: "linear-gradient(135deg, #b91d73 0%, #f953c6 50%, #ff9900 100%)",
    accentColor: "#ffe066",
    featuredCharacterIds: ["mage", "healer", "thief", "knight"],
    pool: [
      { characterId: "mage", weight: 25, isPickup: true },
      { characterId: "healer", weight: 25, isPickup: true },
      { characterId: "thief", weight: 20, isPickup: true },
      { characterId: "knight", weight: 20, isPickup: true },
      { characterId: "hero", weight: 10, isPickup: false },
    ],
  },
  {
    id: "magic-pickup",
    title: "属性魔導士ピックアップ",
    subtitle: "黒魔導士・白魔導士の排出確率が超UP！",
    endDate: "12/15 11:59まで",
    singleCost: 300,
    multiCost: 2700,
    bannerGradient: "linear-gradient(135deg, #1a2a6c 0%, #2a5298 50%, #00d2ff 100%)",
    accentColor: "#00ffff",
    featuredCharacterIds: ["mage", "healer"],
    pool: [
      { characterId: "mage", weight: 40, isPickup: true },
      { characterId: "healer", weight: 40, isPickup: true },
      { characterId: "thief", weight: 8, isPickup: false },
      { characterId: "knight", weight: 8, isPickup: false },
      { characterId: "hero", weight: 4, isPickup: false },
    ],
  },
];

export function getGachaRates(
  gacha: GachaDefinition,
): { characterId: CharacterId; ratePercent: number; isPickup: boolean }[] {
  const totalWeight = gacha.pool.reduce((sum, entry) => sum + entry.weight, 0);
  return gacha.pool.map((entry) => ({
    characterId: entry.characterId,
    ratePercent: Math.round((entry.weight / totalWeight) * 1000) / 10,
    isPickup: Boolean(entry.isPickup),
  }));
}
