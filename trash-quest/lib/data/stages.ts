export type Difficulty = "normal" | "hard" | "very_hard";

export interface StageBattle {
  id: string;
  stage_id: string;
  battle_order: 1 | 2 | 3;
  enemy_id: string;
  enemy_level: number;
}

export interface StageRewardItem {
  item_id: string;
  name: string;
  quantity: number;
  icon_url?: string;
}

export interface StageMaster {
  stage_id: string;
  chapter: number;
  stage_number: number;
  name: string;
  background_url: string;
  base_gold_reward: number;
  base_exp_reward: number;
  drop_items: StageRewardItem[];
}

export const STAGES: StageMaster[] = [
  {
    stage_id: "1-1",
    chapter: 1,
    stage_number: 1,
    name: "砂嵐の階層・入口",
    background_url: "/img/background-home.png",
    base_gold_reward: 150,
    base_exp_reward: 50,
    drop_items: [
      { item_id: "potion_small", name: "小さな回復薬", quantity: 2 },
      { item_id: "enhance_stone", name: "強化のかけら", quantity: 3 },
    ],
  },
  {
    stage_id: "1-2",
    chapter: 1,
    stage_number: 2,
    name: "砂嵐の階層・深部",
    background_url: "/img/background-home.png",
    base_gold_reward: 250,
    base_exp_reward: 80,
    drop_items: [
      { item_id: "potion_small", name: "小さな回復薬", quantity: 3 },
      { item_id: "mp_ether", name: "マナウォーター", quantity: 1 },
    ],
  },
  {
    stage_id: "2-1",
    chapter: 2,
    stage_number: 1,
    name: "闇の領域",
    background_url: "/img/background-home.png",
    base_gold_reward: 400,
    base_exp_reward: 130,
    drop_items: [
      { item_id: "potion_medium", name: "中回復薬", quantity: 2 },
      { item_id: "enhance_stone", name: "強化のかけら", quantity: 5 },
    ],
  },
];

// 1ステージにつき必ず3戦闘（1〜3）・各戦闘で敵1体（3戦目がボス）
export const STAGE_BATTLES: StageBattle[] = [
  // 1-1
  { id: "1-1-1", stage_id: "1-1", battle_order: 1, enemy_id: "slime", enemy_level: 1 },
  { id: "1-1-2", stage_id: "1-1", battle_order: 2, enemy_id: "slime", enemy_level: 2 },
  { id: "1-1-3", stage_id: "1-1", battle_order: 3, enemy_id: "goblin", enemy_level: 3 },

  // 1-2
  { id: "1-2-1", stage_id: "1-2", battle_order: 1, enemy_id: "slime", enemy_level: 3 },
  { id: "1-2-2", stage_id: "1-2", battle_order: 2, enemy_id: "goblin", enemy_level: 4 },
  { id: "1-2-3", stage_id: "1-2", battle_order: 3, enemy_id: "dark_hero", enemy_level: 5 },

  // 2-1
  { id: "2-1-1", stage_id: "2-1", battle_order: 1, enemy_id: "goblin", enemy_level: 6 },
  { id: "2-1-2", stage_id: "2-1", battle_order: 2, enemy_id: "goblin", enemy_level: 7 },
  { id: "2-1-3", stage_id: "2-1", battle_order: 3, enemy_id: "dark_hero", enemy_level: 8 },
];