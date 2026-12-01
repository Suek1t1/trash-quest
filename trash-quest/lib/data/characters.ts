import type { SkillId } from "./skills.ts";

export type CharacterId = "hero" | "mage" | "healer" | "thief" | "knight";

export type CharacterDefinition = {
  id: CharacterId;
  name: string;
  role: string;
  image: string;
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  skills: SkillId[]; // そのキャラクターが使える固有の魔法リスト
};

export const CHARACTERS: Record<CharacterId, CharacterDefinition> = {
  hero: {
    id: "hero",
    name: "勇者ユウタ",
    role: "バランス戦士",
    image: "/img/hero.png",
    maxHp: 40,
    maxMp: 20,
    attack: 5,
    defense: 2,
    // 勇者はレベルアップで覚えた unlockedSkills を優先して使用する
    skills: ["boa", "mukiki"],
  },
  mage: {
    id: "mage",
    name: "黒魔導士",
    role: "属性アタッカー",
    image: "/img/hero.png",
    maxHp: 32,
    maxMp: 50,
    attack: 8,
    defense: 1,
    skills: ["boa", "frizz", "biririn"],
  },
  healer: {
    id: "healer",
    name: "白魔導士",
    role: "支援・状態異常",
    image: "/img/hero.png",
    maxHp: 36,
    maxMp: 45,
    attack: 4,
    defense: 2,
    skills: ["mukiki", "gussurin", "darudaru"],
  },
  thief: {
    id: "thief",
    name: "盗賊",
    role: "毒・スピード",
    image: "/img/hero.png",
    maxHp: 38,
    maxMp: 30,
    attack: 7,
    defense: 2,
    skills: ["guttarin", "zabaan"],
  },
  knight: {
    id: "knight",
    name: "重装騎士",
    role: "高耐久タンク",
    image: "/img/hero.png",
    maxHp: 65,
    maxMp: 20,
    attack: 6,
    defense: 5,
    skills: ["dodoodo", "mukiki"],
  },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];
