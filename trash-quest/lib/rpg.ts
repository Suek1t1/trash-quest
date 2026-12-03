import {
  ENEMIES_BY_ID,
  EnemyDefinition,
  resolveEnemyImageUrl,
} from "./data/enemies";
import {
  STAGE_BATTLES,
  STAGES,
  StageMaster,
  StageRewardItem,
} from "./data/stages";

const RPG_PROGRESS_KEY = "trash_quest_rpg_progress_v1";

// 将来的に全画像を GIF に切り替えるときは true に変更
export const USE_GIF_SPRITES = false;

export interface RpgProgress {
  clearedStageIds: string[]; // 例: ["1-1", "1-2"]
}

export interface BattleEnemyInstance {
  battle_order: 1 | 2 | 3;
  enemy_id: string;
  name: string;
  image_url: string;
  level: number;
  max_hp: number;
  current_hp: number;
  attack: number;
  defense: number;
  is_boss: boolean; // 1ステージ3戦のうち、最後の3戦目（battle_order === 3）が true
}

export interface DamageRecord {
  character_id: string;
  name: string;
  image_url: string;
  total_damage: number;
}

export interface StageClearResult {
  stage: StageMaster;
  earned_gold: number;
  earned_enhance_materials: number;
  earned_items: StageRewardItem[];
  damage_ranking: DamageRecord[]; // 与ダメージ降順ソート済み（先頭がMVP）
}

export function isEnhanceMaterialItem(item: StageRewardItem): boolean {
  return (
    item.item_id === "enhance_stone" ||
    item.item_id === "enhance_material" ||
    item.item_id === "enhanceMaterials" ||
    item.name.includes("強化")
  );
}

// localStorage からクリア状況を取得
export function getRpgProgress(): RpgProgress {
  if (typeof window === "undefined") return { clearedStageIds: [] };
  try {
    const raw = localStorage.getItem(RPG_PROGRESS_KEY);
    if (!raw) return { clearedStageIds: [] };
    return JSON.parse(raw) as RpgProgress;
  } catch {
    return { clearedStageIds: [] };
  }
}

// クリア記録を保存
export function markStageCleared(stageId: string): void {
  if (typeof window === "undefined") return;
  const progress = getRpgProgress();
  if (!progress.clearedStageIds.includes(stageId)) {
    progress.clearedStageIds.push(stageId);
    localStorage.setItem(RPG_PROGRESS_KEY, JSON.stringify(progress));
  }
}

// ステージが開放済みかどうか判定（先頭ステージは常に開放）
export function isStageUnlocked(
  stageIndex: number,
  progress: RpgProgress
): boolean {
  if (stageIndex === 0) return true;
  const prevStage = STAGES[stageIndex - 1];
  if (!prevStage) return false;
  return progress.clearedStageIds.includes(prevStage.stage_id);
}

// 指定ステージの3連戦エネミーデータを生成
export function buildStageEnemies(
  stageId: string,
  useGif = USE_GIF_SPRITES
): BattleEnemyInstance[] {
  const battles = STAGE_BATTLES.filter((b) => b.stage_id === stageId).sort(
    (a, b) => a.battle_order - b.battle_order
  );

  return battles.map((b) => {
    const master: EnemyDefinition | undefined = ENEMIES_BY_ID[b.enemy_id];
    if (!master) {
      throw new Error(`Unknown enemy_id in STAGE_BATTLES: ${b.enemy_id}`);
    }

    const levelScale = 1 + (b.enemy_level - 1) * 0.15;
    const maxHp = Math.round(master.base_max_hp * levelScale);

    return {
      battle_order: b.battle_order,
      enemy_id: master.enemy_id,
      name: master.name,
      image_url: resolveEnemyImageUrl(master.image_url, useGif),
      level: b.enemy_level,
      max_hp: maxHp,
      current_hp: maxHp,
      attack: Math.round(master.base_attack * levelScale),
      defense: Math.round(master.base_defense * levelScale),
      is_boss: b.battle_order === 3,
    };
  });
}

// クリア時のリザルト計算（MVP・ダメージランキング・報酬）
export function createStageClearResult(
  stage: StageMaster,
  damageRecords: DamageRecord[]
): StageClearResult {
  const sortedRanking = [...damageRecords].sort(
    (a, b) => b.total_damage - a.total_damage
  );

  const dropItems = stage.drop_items.map((item) => ({ ...item }));
  const earnedEnhanceMaterials = dropItems.reduce(
    (sum, item) => (isEnhanceMaterialItem(item) ? sum + item.quantity : sum),
    0
  );

  return {
    stage,
    earned_gold: stage.base_gold_reward,
    earned_enhance_materials: earnedEnhanceMaterials,
    earned_items: dropItems,
    damage_ranking: sortedRanking,
  };
}