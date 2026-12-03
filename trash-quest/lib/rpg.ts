import {
  ENEMIES_BY_ID,
  EnemyDefinition,
  resolveEnemyImageUrl,
} from "./data/enemies";
import {
  Difficulty,
  STAGE_BATTLES,
  STAGES,
  StageMaster,
  StageRewardItem,
} from "./data/stages";

const RPG_PROGRESS_KEY = "trash_quest_rpg_progress_v1";

// 将来的に全画像を GIF に切り替えるときは true に変更（または設定から切り替え）
export const USE_GIF_SPRITES = false;

export interface RpgProgress {
  clearedStageKeys: string[]; // 例: ["normal:1-1", "hard:1-1"]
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
  difficulty: Difficulty;
  earned_gold: number;
  earned_exp: number;
  earned_items: StageRewardItem[];
  damage_ranking: DamageRecord[]; // 与ダメージ降順ソート済み（先頭がMVP）
}

// 難易度ごとの倍率設定
export const DIFFICULTY_MULTIPLIER: Record<
  Difficulty,
  { label: string; stat: number; reward: number }
> = {
  normal: { label: "Normal", stat: 1.0, reward: 1.0 },
  hard: { label: "Hard", stat: 1.6, reward: 1.5 },
  very_hard: { label: "VeryHard", stat: 2.4, reward: 2.2 },
};

// localStorage からクリア状況を取得
export function getRpgProgress(): RpgProgress {
  if (typeof window === "undefined") return { clearedStageKeys: [] };
  try {
    const raw = localStorage.getItem(RPG_PROGRESS_KEY);
    if (!raw) return { clearedStageKeys: [] };
    return JSON.parse(raw) as RpgProgress;
  } catch {
    return { clearedStageKeys: [] };
  }
}

// クリア記録を保存
export function markStageCleared(difficulty: Difficulty, stageId: string): void {
  if (typeof window === "undefined") return;
  const progress = getRpgProgress();
  const key = `${difficulty}:${stageId}`;
  if (!progress.clearedStageKeys.includes(key)) {
    progress.clearedStageKeys.push(key);
    localStorage.setItem(RPG_PROGRESS_KEY, JSON.stringify(progress));
  }
}

// ステージが開放済みかどうか判定
export function isStageUnlocked(
  difficulty: Difficulty,
  stageIndex: number,
  progress: RpgProgress
): boolean {
  if (stageIndex === 0) return true;
  const prevStage = STAGES[stageIndex - 1];
  if (!prevStage) return false;
  return progress.clearedStageKeys.includes(`${difficulty}:${prevStage.stage_id}`);
}

// 指定ステージ・難易度の3連戦エネミーデータを生成
export function buildStageEnemies(
  stageId: string,
  difficulty: Difficulty,
  useGif = USE_GIF_SPRITES
): BattleEnemyInstance[] {
  const mult = DIFFICULTY_MULTIPLIER[difficulty].stat;
  const battles = STAGE_BATTLES.filter((b) => b.stage_id === stageId).sort(
    (a, b) => a.battle_order - b.battle_order
  );

  return battles.map((b) => {
    const master: EnemyDefinition | undefined = ENEMIES_BY_ID[b.enemy_id];
    if (!master) {
      throw new Error(`Unknown enemy_id in STAGE_BATTLES: ${b.enemy_id}`);
    }

    const levelScale = 1 + (b.enemy_level - 1) * 0.15;
    const maxHp = Math.round(master.base_max_hp * levelScale * mult);

    return {
      battle_order: b.battle_order,
      enemy_id: master.enemy_id,
      name: master.name,
      image_url: resolveEnemyImageUrl(master.image_url, useGif),
      level: b.enemy_level,
      max_hp: maxHp,
      current_hp: maxHp,
      attack: Math.round(master.base_attack * levelScale * mult),
      defense: Math.round(master.base_defense * levelScale * mult),
      is_boss: b.battle_order === 3, // ステージ最後の戦闘（3戦目）をボス扱い
    };
  });
}

// クリア時のリザルト計算（MVP・ダメージランキング・報酬）
export function createStageClearResult(
  stage: StageMaster,
  difficulty: Difficulty,
  damageRecords: DamageRecord[]
): StageClearResult {
  const rewardMult = DIFFICULTY_MULTIPLIER[difficulty].reward;
  const sortedRanking = [...damageRecords].sort(
    (a, b) => b.total_damage - a.total_damage
  );

  return {
    stage,
    difficulty,
    earned_gold: Math.round(stage.base_gold_reward * rewardMult),
    earned_exp: Math.round(stage.base_exp_reward * rewardMult),
    earned_items: stage.drop_items.map((item) => ({
      ...item,
      quantity: Math.max(1, Math.round(item.quantity * rewardMult)),
    })),
    damage_ranking: sortedRanking,
  };
}