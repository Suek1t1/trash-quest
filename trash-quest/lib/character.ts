import {
  CHARACTERS,
  CHARACTER_IDS,
  type CharacterDefinition,
  type CharacterId,
} from "./data/characters.ts";
import { SKILLS, SKILL_IDS, type SkillId } from "./game.ts";

export type CharacterProgress = {
  level: number;
  exp: number;
};

export type CharacterComputedStats = CharacterDefinition & {
  level: number;
  exp: number;
  expToNext: number;
};

export type CharacterEnhanceOutcome = {
  characterId: CharacterId;
  before: CharacterComputedStats;
  after: CharacterComputedStats;
  nextProgress: Record<CharacterId, CharacterProgress>;
  earnedExp: number;
  levelsGained: number;
  unlockedSkills: SkillId[];
};

export const EXP_PER_MATERIAL = 100;

const LEVEL_UP_GROWTH = {
  maxHp: 4,
  maxMp: 2,
  attack: 3,
  defense: 2,
};

export function defaultCharacterCounts(): Record<CharacterId, number> {
  return Object.fromEntries(
    CHARACTER_IDS.map((id) => [id, id === "hero" ? 1 : 0]),
  ) as Record<CharacterId, number>;
}

export function defaultCharacterProgress(): Record<CharacterId, CharacterProgress> {
  return Object.fromEntries(
    CHARACTER_IDS.map((id) => [id, { level: 1, exp: 0 }]),
  ) as Record<CharacterId, CharacterProgress>;
}

export function deriveOwnedIds(counts: Record<CharacterId, number>): CharacterId[] {
  return CHARACTER_IDS.filter((id) => (counts[id] ?? 0) > 0);
}

/**
 * 次のキャラクターレベルまでに必要なEXP
 */
export function getExpToNext(level: number): number {
  return 75 + (level - 1) * 12;
}

/**
 * 指定キャラクターのレベル・経験値から現在ステータスと習得魔法を計算する
 */
export function computeCharacterStats(
  characterId: CharacterId,
  progressMap: Record<CharacterId, CharacterProgress> | undefined,
  fallbackHero?: { level: number; exp: number },
): CharacterComputedStats {
  const base = CHARACTERS[characterId] ?? CHARACTERS.hero;
  const progress = progressMap?.[characterId] ?? {
    level: characterId === "hero" && fallbackHero ? fallbackHero.level : 1,
    exp: characterId === "hero" && fallbackHero ? fallbackHero.exp : 0,
  };
  const level = Math.max(1, progress.level);
  const gainedLevels = level - 1;

  // 勇者はレベルに応じたスキル解放、他キャラはマスタ定義の固有魔法を使用
  const skills: SkillId[] =
    characterId === "hero"
      ? SKILL_IDS.filter((id) => level >= SKILLS[id].unlockLevel)
      : base.skills;

  return {
    ...base,
    level,
    exp: progress.exp,
    expToNext: getExpToNext(level),
    maxHp: base.maxHp + gainedLevels * LEVEL_UP_GROWTH.maxHp,
    maxMp: base.maxMp + gainedLevels * LEVEL_UP_GROWTH.maxMp,
    attack: base.attack + gainedLevels * LEVEL_UP_GROWTH.attack,
    defense: base.defense + gainedLevels * LEVEL_UP_GROWTH.defense,
    skills,
  };
}

/**
 * 指定キャラクターに経験値を与えた場合のレベルアップ計算（純粋関数）
 */
export function calculateCharacterEnhance(
  progressMap: Record<CharacterId, CharacterProgress>,
  characterId: CharacterId,
  earnedExp: number,
): CharacterEnhanceOutcome {
  const before = computeCharacterStats(characterId, progressMap);

  let level = before.level;
  let exp = before.exp + earnedExp;
  let levelsGained = 0;

  while (exp >= getExpToNext(level)) {
    exp -= getExpToNext(level);
    level += 1;
    levelsGained += 1;
  }

  const nextProgress: Record<CharacterId, CharacterProgress> = {
    ...defaultCharacterProgress(),
    ...progressMap,
    [characterId]: { level, exp },
  };

  const after = computeCharacterStats(characterId, nextProgress);
  const unlockedSkills = after.skills.filter(
    (skillId) => !before.skills.includes(skillId),
  );

  return {
    characterId,
    before,
    after,
    nextProgress,
    earnedExp,
    levelsGained,
    unlockedSkills,
  };
}

/**
 * パーティー編成ID配列を所持状況に合わせて正規化する（1〜4人）
 */
export function sanitizePartyIds(
  counts: Record<CharacterId, number>,
  candidateIds: CharacterId[],
): CharacterId[] {
  const ownedIds = deriveOwnedIds(counts);
  const validIds = candidateIds
    .filter((id) => ownedIds.includes(id))
    .slice(0, 4);

  return validIds.length > 0 ? validIds : ["hero"];
}

/**
 * パーティーメンバーの実体データ配列を構築する
 */
export function buildPartyMembers(
  partyIds: CharacterId[],
  progressMap: Record<CharacterId, CharacterProgress>,
): CharacterDefinition[] {
  return partyIds.map((id) => {
    const stats = computeCharacterStats(id, progressMap);
    return {
      id: stats.id,
      name: stats.name,
      role: stats.role,
      image: stats.image,
      maxHp: stats.maxHp,
      maxMp: stats.maxMp,
      attack: stats.attack,
      defense: stats.defense,
      skills: stats.skills,
    };
  });
}
