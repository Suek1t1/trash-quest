import { ACHIEVEMENTS, evaluateAchievements } from "./achievements.ts";
import {
  buildPartyMembers,
  calculateCharacterEnhance,
  computeCharacterStats,
  defaultCharacterCounts,
  defaultCharacterProgress,
  deriveOwnedIds,
  EXP_PER_MATERIAL,
  sanitizePartyIds,
  type CharacterComputedStats,
  type CharacterEnhanceOutcome,
  type CharacterProgress,
} from "./character.ts";
import type { CharacterDefinition, CharacterId } from "./data/characters.ts";
import { GACHAS, type GachaDefinition } from "./data/gachas.ts";
import { ITEM_IDS, type ItemId } from "./game.ts";

// 既存画面との互換性のため character.ts の型・定数を再エクスポート
export {
  EXP_PER_MATERIAL,
  getExpToNext,
  type CharacterComputedStats,
  type CharacterProgress,
} from "./character.ts";

export type DetectionLevel = "lv1" | "lv2" | "lv3" | "lv4";

export type PlayerStats = {
  totalCleanups: number;
  totalTrashCollected: number;
  totalGachaPulls: number;
  totalEnhancements: number;
};

export type PlayerState = {
  // プレイヤー（顧客アカウント）固有情報
  playerName: string;
  playerLevel: number;
  playerExp: number;
  playerExpToNext: number;
  stats: PlayerStats;
  claimedAchievementIds: string[];

  // 所持通貨・資産・インベントリ
  gold: number;
  enhanceMaterials: number;
  inventory: Record<ItemId, number>;
  highestFloor: number;

  // キャラクター所持・成長・編成データ
  characterCounts: Record<CharacterId, number>;
  characterProgress: Record<CharacterId, CharacterProgress>;
  ownedCharacterIds: CharacterId[];
  partyIds: CharacterId[];

  // 後方互換フィールド（勇者heroの現在ステータス同期用）
  level: number;
  exp: number;
  expToNext: number;
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  unlockedSkills: string[];
};

export type QuestReward = {
  player: PlayerState;
  earnedExp: number;
  earnedGold: number;
  earnedMaterials: number;
  earnedPlayerExp: number;
  earnedItem: ItemId | null;
};

export type EnhanceResult = Omit<CharacterEnhanceOutcome, "nextProgress"> & {
  player: PlayerState;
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

export const EXP_BY_LEVEL: Record<DetectionLevel, number> = {
  lv1: 25,
  lv2: 50,
  lv3: 100,
  lv4: 200,
};

function emptyInventory(): Record<ItemId, number> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<
    ItemId,
    number
  >;
}

function defaultStats(): PlayerStats {
  return {
    totalCleanups: 0,
    totalTrashCollected: 0,
    totalGachaPulls: 0,
    totalEnhancements: 0,
  };
}

/**
 * 次のプレイヤーランクまでに必要なEXP
 */
export function getPlayerExpToNext(playerLevel: number): number {
  return 100 + (playerLevel - 1) * 50;
}

/**
 * プレイヤー経験値を加算し、プレイヤーランクアップを計算する
 */
export function addPlayerExp(
  player: PlayerState,
  gainedExp: number,
): PlayerState {
  if (gainedExp <= 0) return player;

  let level = Math.max(1, player.playerLevel);
  let exp = Math.max(0, player.playerExp) + gainedExp;

  while (exp >= getPlayerExpToNext(level)) {
    exp -= getPlayerExpToNext(level);
    level += 1;
  }

  return {
    ...player,
    playerLevel: level,
    playerExp: exp,
    playerExpToNext: getPlayerExpToNext(level),
  };
}

function syncHeroFields(player: PlayerState): PlayerState {
  const heroStats = computeCharacterStats("hero", player.characterProgress, {
    level: player.level,
    exp: player.exp,
  });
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
  playerName: "ユウタ",
  playerLevel: 1,
  playerExp: 0,
  playerExpToNext: 100,
  stats: defaultStats(),
  claimedAchievementIds: [],
  gold: 1661,
  enhanceMaterials: 5,
  inventory: emptyInventory(),
  highestFloor: 1,
  characterCounts: defaultCharacterCounts(),
  characterProgress: defaultCharacterProgress(),
  ownedCharacterIds: ["hero"],
  partyIds: ["hero"],
  level: 1,
  exp: 0,
  expToNext: 75,
  maxHp: 40,
  maxMp: 20,
  attack: 5,
  defense: 2,
  unlockedSkills: [],
};

export function getCharacterStats(
  player: PlayerState,
  characterId: CharacterId,
): CharacterComputedStats {
  return computeCharacterStats(characterId, player.characterProgress, {
    level: player.level,
    exp: player.exp,
  });
}

export function calculateQuestExp(levels: DetectionLevel[]): number {
  return levels.reduce((total, level) => total + EXP_BY_LEVEL[level], 0);
}

/**
 * 掃除クエストの報酬計算（ゴールド・強化素材・アイテム・プレイヤーEXP・統計更新）
 */
export function applyQuestReward(
  current: PlayerState,
  levels: DetectionLevel[],
  earnedItem: ItemId | null = null,
): QuestReward {
  const earnedExp = calculateQuestExp(levels);
  const earnedGold = Math.max(50, Math.floor(earnedExp * 0.4));
  const earnedMaterials = Math.max(1, Math.round(earnedExp / 100));
  const earnedPlayerExp = Math.max(20, Math.floor(earnedExp * 0.1));

  const updated = addPlayerExp(
    {
      ...current,
      gold: current.gold + earnedGold,
      enhanceMaterials: (current.enhanceMaterials ?? 0) + earnedMaterials,
      stats: {
        ...defaultStats(),
        ...current.stats,
        totalCleanups: (current.stats?.totalCleanups ?? 0) + 1,
        totalTrashCollected:
          (current.stats?.totalTrashCollected ?? 0) + levels.length,
      },
      claimedAchievementIds: [...(current.claimedAchievementIds ?? [])],
      unlockedSkills: [...current.unlockedSkills],
      inventory: { ...current.inventory },
      characterCounts: { ...current.characterCounts },
      characterProgress: { ...current.characterProgress },
      ownedCharacterIds: [...current.ownedCharacterIds],
      partyIds: [...current.partyIds],
    },
    earnedPlayerExp,
  );

  if (earnedItem) updated.inventory[earnedItem] += 1;

  return {
    player: updated,
    earnedExp,
    earnedGold,
    earnedMaterials,
    earnedPlayerExp,
    earnedItem,
  };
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

  const outcome = calculateCharacterEnhance(
    current.characterProgress,
    characterId,
    materialCount * EXP_PER_MATERIAL,
  );

  const nextPlayer = syncHeroFields({
    ...current,
    enhanceMaterials: available - materialCount,
    characterProgress: outcome.nextProgress,
    stats: {
      ...defaultStats(),
      ...current.stats,
      totalEnhancements: (current.stats?.totalEnhancements ?? 0) + 1,
    },
  });

  return {
    player: nextPlayer,
    characterId: outcome.characterId,
    before: outcome.before,
    after: outcome.after,
    earnedExp: outcome.earnedExp,
    levelsGained: outcome.levelsGained,
    unlockedSkills: outcome.unlockedSkills,
  };
}

/**
 * 達成済みの実績報酬を受け取る
 */
export function claimAchievement(
  current: PlayerState,
  achievementId: string,
): PlayerState | null {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!def) return null;

  const statuses = evaluateAchievements(current);
  const targetStatus = statuses.find((s) => s.id === achievementId);
  if (!targetStatus || !targetStatus.isCompleted || targetStatus.isClaimed) {
    return null;
  }

  const withRewards: PlayerState = {
    ...current,
    gold: current.gold + def.reward.gold,
    enhanceMaterials:
      (current.enhanceMaterials ?? 0) + def.reward.enhanceMaterials,
    claimedAchievementIds: [
      ...(current.claimedAchievementIds ?? []),
      achievementId,
    ],
  };

  return addPlayerExp(withRewards, def.reward.playerExp);
}

/**
 * プレイヤー名の変更
 */
export function updatePlayerName(
  current: PlayerState,
  newName: string,
): PlayerState {
  const trimmed = newName.trim();
  if (!trimmed) return current;
  return {
    ...current,
    playerName: trimmed.slice(0, 12),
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
    stats: {
      ...defaultStats(),
      ...current.stats,
      totalGachaPulls: (current.stats?.totalGachaPulls ?? 0) + count,
    },
  };

  return { player: nextPlayer, results };
}

export function updatePartyIds(
  current: PlayerState,
  newPartyIds: CharacterId[],
): PlayerState {
  return {
    ...current,
    partyIds: sanitizePartyIds(current.characterCounts, newPartyIds),
  };
}

export function getPartyMembers(player: PlayerState): CharacterDefinition[] {
  return buildPartyMembers(player.partyIds, player.characterProgress);
}

function freshPlayer(): PlayerState {
  const counts = defaultCharacterCounts();
  return syncHeroFields({
    ...DEFAULT_PLAYER,
    stats: defaultStats(),
    claimedAchievementIds: [],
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
    if (!parsed.characterProgress?.hero && typeof parsed.level === "number") {
      mergedProgress.hero = {
        level: Math.max(1, parsed.level),
        exp: Math.max(0, parsed.exp ?? 0),
      };
    }

    const validParty = sanitizePartyIds(
      mergedCounts,
      Array.isArray(parsed.partyIds) ? parsed.partyIds : ["hero"],
    );

    const playerLevel = Math.max(1, parsed.playerLevel ?? 1);

    cachedPlayer = syncHeroFields({
      ...freshPlayer(),
      ...parsed,
      playerName: parsed.playerName || "ユウタ",
      playerLevel,
      playerExp: Math.max(0, parsed.playerExp ?? 0),
      playerExpToNext: getPlayerExpToNext(playerLevel),
      stats: { ...defaultStats(), ...(parsed.stats ?? {}) },
      claimedAchievementIds: Array.isArray(parsed.claimedAchievementIds)
        ? parsed.claimedAchievementIds
        : [],
      inventory: { ...DEFAULT_PLAYER.inventory, ...parsed.inventory },
      enhanceMaterials: parsed.enhanceMaterials ?? 5,
      characterCounts: mergedCounts,
      characterProgress: mergedProgress,
      ownedCharacterIds: ownedIds,
      partyIds: validParty,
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
