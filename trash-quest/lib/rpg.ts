import { loadPlayer, savePlayer, type PlayerState } from "./player";
import type { GameData, StageMaster } from "./use-game-data";

export interface BattleEnemyInstance {
  enemy_id: string;
  name: string;
  level: number;
  max_hp: number;
  current_hp: number;
  attack: number;
  defense: number;
  image_url: string;
  is_boss: boolean;
}

export interface DamageRecord {
  character_id: string;
  name: string;
  image_url: string;
  total_damage: number;
}

export interface EarnedItemRecord {
  item_id: string;
  name: string;
  quantity: number;
  is_material?: boolean;
}

export interface StageClearResult {
  stage: StageMaster;
  earned_gold: number;
  earned_items: EarnedItemRecord[];
  damage_ranking: DamageRecord[];
}

export function isEnhanceMaterialItem(item: EarnedItemRecord): boolean {
  return Boolean(item.is_material) || item.item_id === "enhance_material";
}

export function isStageUnlocked(
  stageIndex: number,
  player: PlayerState,
): boolean {
  return stageIndex < Math.max(1, player.highestFloor);
}

export function isStageCleared(
  stageIndex: number,
  player: PlayerState,
): boolean {
  return stageIndex + 1 < Math.max(1, player.highestFloor);
}

export function markStageCleared(stageIndex: number): void {
  const current = loadPlayer();
  const nextFloor = Math.max(current.highestFloor, stageIndex + 2);
  savePlayer({
    ...current,
    highestFloor: nextFloor,
  });
}

export function buildStageEnemies(stage: StageMaster): BattleEnemyInstance[] {
  const battles = stage.battles ?? [];
  if (battles.length > 0) {
    return battles.map((b, idx) => {
      const lv = Math.max(1, b.enemy_level);
      const scale = 1 + (lv - 1) * 0.15;
      const baseHp = b.enemy?.base_max_hp ?? 80;
      const baseAtk = b.enemy?.base_attack ?? 14;
      const baseDef = b.enemy?.base_defense ?? 6;
      const maxHp = Math.round(baseHp * scale);

      return {
        enemy_id: b.enemy_id,
        name: b.enemy?.name ?? `モンスター Lv.${lv}`,
        level: lv,
        max_hp: maxHp,
        current_hp: maxHp,
        attack: Math.round(baseAtk * scale),
        defense: Math.round(baseDef * scale),
        image_url: b.enemy?.image_url ?? "/img/slime.png",
        is_boss: b.battle_order === 3 || idx === battles.length - 1,
      };
    });
  }

  return [
    {
      enemy_id: "slime_fallback",
      name: "ダストスライム",
      level: 1,
      max_hp: 80,
      current_hp: 80,
      attack: 14,
      defense: 6,
      image_url: "/img/slime.png",
      is_boss: false,
    },
  ];
}

export function createStageClearResult(
  stage: StageMaster,
  stageIndex: number,
  records: DamageRecord[],
  gameData?: GameData | null,
): StageClearResult {
  const orderNum = stageIndex + 1;
  const earnedGold = 100 + orderNum * 50;

  const earnedItems: EarnedItemRecord[] = [
    {
      item_id: "enhance_material",
      name: "強化素材",
      quantity: Math.max(1, stage.chapter),
      is_material: true,
    },
  ];

  const itemsPool = gameData?.itemList ?? [];
  if (itemsPool.length > 0) {
    const dropItem = itemsPool[stageIndex % itemsPool.length];
    earnedItems.push({
      item_id: dropItem.item_id,
      name: dropItem.name,
      quantity: 1,
    });
  }

  const sortedRanking = [...records].sort(
    (a, b) => b.total_damage - a.total_damage,
  );

  return {
    stage,
    earned_gold: earnedGold,
    earned_items: earnedItems,
    damage_ranking: sortedRanking,
  };
}