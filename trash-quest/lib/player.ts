import {
  CHARACTERS,
  CHARACTER_IDS,
  type CharacterDefinition,
  type CharacterId,
} from "./data/characters.ts";
import { GACHAS, type GachaDefinition } from "./data/gachas.ts";
import { ITEM_IDS, SKILLS, SKILL_IDS, type ItemId, type SkillId } from "./game.ts";

export type DetectionLevel = "lv1" | "lv2" | "lv3" | "lv4";

export type CharacterProgress = {
  level: number;
  exp: number;
};

export type CharacterComputedStats = CharacterDefinition & {
  level: number;
  exp: number;
  expToNext: number;
};

export type PlayerState = {
  level: number;
  exp: number;
  expToNext: number;
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  unlockedSkills: string[];
  inventory: Record<ItemId, number>;
  highestFloor: number;
  gold: number;
  enhanceMaterials: number;
  characterCounts: Record<CharacterId, number>;
  characterProgress: Record<CharacterId, CharacterProgress>;
  ownedCharacterIds: CharacterId[];
  partyIds: CharacterId[];
};

export type QuestReward = {
  player: PlayerState;
  earnedExp: number;
  earnedGold: number;
  earnedMaterials: number;
  earnedItem: ItemId | null;
};

export type EnhanceResult = {
  player: PlayerState;
  characterId: CharacterId;
  before: CharacterComputedStats;
  after: CharacterComputedStats;
  earnedExp: number;
  levelsGained: number;
  unlockedSkills: SkillId[];
};

export type GachaPullItem = {
  characterId: CharacterId;
  isNew: boolean;
  newCount: number;
};

export type GachaDrawResult = {
  player: PlayerState;
  results: GachaPullItem[];
};

const STORAGE_KEY = "player_state_v2";
let cachedValue: string | null | undefined;
let cachedPlayer: PlayerState;
const listeners = new Set<() => void>();

export const EXP_PER_MATERIAL = 100;

function emptyInventory(): Record<ItemId, number> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<
    ItemId,
    number
  >;
}

function defaultCharacterCounts(): Record<CharacterId, number> {
  return Object.fromEntries(
    CHARACTER_IDS.map((id) => [id, id === "hero" ? 1 : 0]),
  ) as Record<CharacterId, number>;
}

function defaultCharacterProgress(): Record<CharacterId, CharacterProgress> {
  return Object.fromEntries(
    CHARACTER_IDS.map((id) => [id, { level: 1, exp: 0 }]),
  ) as Record<CharacterId, CharacterProgress>;
}

function deriveOwnedIds(counts: Record<CharacterId, number>): CharacterId[] {
  return CHARACTER_IDS.filter((id) => (counts[id] ?? 0) > 0);
}

export const EXP_BY_LEVEL: Record<DetectionLevel, number> = {
  lv1: 25,
  lv2: 50,
  lv3: 100,
  lv4: 200,
};

const LEVEL_UP_GROWTH = {
  maxHp: 4,
  maxMp: 2,
  attack: 3,
  defense: 2,
};

export function getExpToNext(level: number): number {
  return 75 + (level - 1) * 12;
}

/**
 * 指定キャラクターのレベル・経験値から現在ステータスと習得魔法を計算する
 */
export function getCharacterStats(
  player: PlayerState,
  characterId: CharacterId,
): CharacterComputedStats {
  const base = CHARACTERS[characterId] ?? CHARACTERS.hero;
  const progress = player.characterProgress?.[characterId] ?? {
    level: characterId === "hero" ? player.level : 1,
    exp: characterId === "hero" ? player.exp : 0,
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

function syncHeroFields(player: PlayerState): PlayerState {
  const heroStats = getCharacterStats(player, "hero");
  return {
    ...player,
    level: heroStats.level,
    exp: heroStats.exp,
    expToNext: heroStats.expToNext,
    maxHp: heroStats.maxHp,
    maxMp: heroStats.maxMp,
    attack: heroStats.attack,
    defense: heroStats.defense,
    unlockedSkills: [...heroStats.skills],
  };
}

export const DEFAULT_PLAYER: PlayerState = {
  level: 1,
  exp: 0,
  expToNext: 75,
  maxHp: 40,
  maxMp: 20,
  attack: 5,
  defense: 2,
  unlockedSkills: [],
  inventory: emptyInventory(),
  highestFloor: 1,
  gold: 1661,
  enhanceMaterials: 5,
  characterCounts: defaultCharacterCounts(),
  characterProgress: defaultCharacterProgress(),
  ownedCharacterIds: ["hero"],
  partyIds: ["hero"],
};

export function calculateQuestExp(levels: DetectionLevel[]): number {
  return levels.reduce((total, level) => total + EXP_BY_LEVEL[level], 0);
}

/**
 * 掃除クエストの報酬計算（直接レベルアップはせず、ゴールド・強化素材・アイテムを付与）
 */
export function applyQuestReward(
  current: PlayerState,
  levels: DetectionLevel[],
  earnedItem: ItemId | null = null,
): QuestReward {
  const earnedExp = calculateQuestExp(levels);
  const earnedGold = Math.max(50, Math.floor(earnedExp * 0.4));
  const earnedMaterials = Math.max(1, Math.round(earnedExp / 100));

  const player: PlayerState = {
    ...current,
    gold: current.gold + earnedGold,
    enhanceMaterials: (current.enhanceMaterials ?? 0) + earnedMaterials,
    unlockedSkills: [...current.unlockedSkills],
    inventory: { ...current.inventory },
    characterCounts: { ...current.characterCounts },
    characterProgress: { ...current.characterProgress },
    ownedCharacterIds: [...current.ownedCharacterIds],
    partyIds: [...current.partyIds],
  };

  if (earnedItem) player.inventory[earnedItem] += 1;

  return { player, earnedExp, earnedGold, earnedMaterials, earnedItem };
}

/**
 * 強化素材を消費して指定キャラクターをレベルアップさせる
 */
export function enhanceCharacter(
  current: PlayerState,
  characterId: CharacterId,
  materialCount: number,
): EnhanceResult | null {
  const available = current.enhanceMaterials ?? 0;
  if (materialCount <= 0 || available < materialCount) return null;
  if ((current.characterCounts?.[characterId] ?? 0) <= 0) return null;

  const before = getCharacterStats(current, characterId);
  const earnedExp = materialCount * EXP_PER_MATERIAL;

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
    ...current.characterProgress,
    [characterId]: { level, exp },
  };

  const nextPlayer = syncHeroFields({
    ...current,
    enhanceMaterials: available - materialCount,
    characterProgress: nextProgress,
  });

  const after = getCharacterStats(nextPlayer, characterId);
  const unlockedSkills = after.skills.filter(
    (skillId) => !before.skills.includes(skillId),
  );

  return {
    player: nextPlayer,
    characterId,
    before,
    after,
    earnedExp,
    levelsGained,
    unlockedSkills,
  };
}

export function buyItem(
  current: PlayerState,
  itemId: ItemId,
  price: number,
): PlayerState | null {
  if (current.gold < price) return null;

  return {
    ...current,
    gold: current.gold - price,
    inventory: {
      ...current.inventory,
      [itemId]: current.inventory[itemId] + 1,
    },
  };
}

export function drawGacha(
  current: PlayerState,
  gachaId: string,
  count: 1 | 10,
  randomFn: () => number = Math.random,
): GachaDrawResult | null {
  const gacha: GachaDefinition | undefined = GACHAS.find(
    (g) => g.id === gachaId,
  );
  if (!gacha) return null;

  const cost = count === 1 ? gacha.singleCost : gacha.multiCost;
  if (current.gold < cost) return null;

  const totalWeight = gacha.pool.reduce((sum, entry) => sum + entry.weight, 0);
  const nextCounts: Record<CharacterId, number> = {
    ...defaultCharacterCounts(),
    ...current.characterCounts,
  };
  const results: GachaPullItem[] = [];

  for (let i = 0; i < count; i++) {
    let roll = randomFn() * totalWeight;
    let pickedId: CharacterId = gacha.pool[0].characterId;

    for (const entry of gacha.pool) {
      roll -= entry.weight;
      if (roll < 0) {
        pickedId = entry.characterId;
        break;
      }
    }

    const prevCount = nextCounts[pickedId] ?? 0;
    const newCount = prevCount + 1;
    nextCounts[pickedId] = newCount;

    results.push({
      characterId: pickedId,
      isNew: prevCount === 0,
      newCount,
    });
  }

  const nextPlayer: PlayerState = {
    ...current,
    gold: current.gold - cost,
    characterCounts: nextCounts,
    ownedCharacterIds: deriveOwnedIds(nextCounts),
  };

  return { player: nextPlayer, results };
}

export function updatePartyIds(
  current: PlayerState,
  newPartyIds: CharacterId[],
): PlayerState {
  const ownedIds = deriveOwnedIds(current.characterCounts);
  const validIds = newPartyIds
    .filter((id) => ownedIds.includes(id))
    .slice(0, 4);

  return {
    ...current,
    partyIds: validIds.length > 0 ? validIds : ["hero"],
  };
}

/**
 * 現在のパーティメンバーの実体データ配列を取得する（各キャラの成長レベル反映済み）
 */
export function getPartyMembers(player: PlayerState): CharacterDefinition[] {
  return player.partyIds.map((id) => {
    const stats = getCharacterStats(player, id);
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

function freshPlayer(): PlayerState {
  const counts = defaultCharacterCounts();
  return syncHeroFields({
    ...DEFAULT_PLAYER,
    unlockedSkills: [],
    inventory: { ...DEFAULT_PLAYER.inventory },
    characterCounts: counts,
    characterProgress: defaultCharacterProgress(),
    ownedCharacterIds: deriveOwnedIds(counts),
    partyIds: ["hero"],
  });
}

export function loadPlayer(): PlayerState {
  if (typeof window === "undefined") return freshPlayer();

  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === cachedValue && cachedPlayer) return cachedPlayer;

  cachedValue = saved;
  if (!saved) {
    cachedPlayer = freshPlayer();
    return cachedPlayer;
  }

  try {
    const parsed = JSON.parse(saved) as Partial<PlayerState>;
    const mergedCounts: Record<CharacterId, number> = {
      ...defaultCharacterCounts(),
      ...(parsed.characterCounts ?? {}),
    };
    if ((mergedCounts.hero ?? 0) < 1) {
      mergedCounts.hero = 1;
    }
    const ownedIds = deriveOwnedIds(mergedCounts);

    const mergedProgress: Record<CharacterId, CharacterProgress> = {
      ...defaultCharacterProgress(),
      ...(parsed.characterProgress ?? {}),
    };
    // 旧セーブデータからの移行：heroのレベルを引き継ぐ
    if (!parsed.characterProgress?.hero && typeof parsed.level === "number") {
      mergedProgress.hero = {
        level: Math.max(1, parsed.level),
        exp: Math.max(0, parsed.exp ?? 0),
      };
    }

    const validParty = Array.isArray(parsed.partyIds)
      ? parsed.partyIds
          .filter((id): id is CharacterId => ownedIds.includes(id))
          .slice(0, 4)
      : ["hero" as CharacterId];

    cachedPlayer = syncHeroFields({
      ...freshPlayer(),
      ...parsed,
      inventory: { ...DEFAULT_PLAYER.inventory, ...parsed.inventory },
      enhanceMaterials: parsed.enhanceMaterials ?? 5,
      characterCounts: mergedCounts,
      characterProgress: mergedProgress,
      ownedCharacterIds: ownedIds,
      partyIds: validParty.length > 0 ? validParty : ["hero"],
    });
  } catch {
    cachedPlayer = freshPlayer();
  }
  return cachedPlayer;
}

export function savePlayer(player: PlayerState): void {
  const normalized = syncHeroFields(player);
  const value = JSON.stringify(normalized);
  cachedValue = value;
  cachedPlayer = normalized;
  window.localStorage.setItem(STORAGE_KEY, value);
  listeners.forEach((listener) => listener());
}

export function resetPlayer(): void {
  savePlayer(freshPlayer());
}

export function subscribePlayer(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cachedValue = undefined;
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}
