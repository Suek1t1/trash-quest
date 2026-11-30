import {
  CHARACTERS,
  CHARACTER_IDS,
  type CharacterDefinition,
  type CharacterId,
} from "./data/characters.ts";
import { GACHAS, type GachaDefinition } from "./data/gachas.ts";
import { ITEM_IDS, SKILLS, SKILL_IDS, type ItemId, type SkillId } from "./game.ts";

export type DetectionLevel = "lv1" | "lv2" | "lv3" | "lv4";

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
  characterCounts: Record<CharacterId, number>;
  ownedCharacterIds: CharacterId[];
  partyIds: CharacterId[];
};

export type QuestReward = {
  player: PlayerState;
  earnedExp: number;
  levelsGained: number;
  unlockedSkills: string[];
  earnedItem: ItemId | null;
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

function deriveOwnedIds(counts: Record<CharacterId, number>): CharacterId[] {
  return CHARACTER_IDS.filter((id) => (counts[id] ?? 0) > 0);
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
  characterCounts: defaultCharacterCounts(),
  ownedCharacterIds: ["hero"],
  partyIds: ["hero"],
};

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

export function calculateQuestExp(levels: DetectionLevel[]): number {
  return levels.reduce((total, level) => total + EXP_BY_LEVEL[level], 0);
}

export function applyQuestReward(
  current: PlayerState,
  levels: DetectionLevel[],
  earnedItem: ItemId | null = null,
): QuestReward {
  const earnedExp = calculateQuestExp(levels);
  const player: PlayerState = {
    ...current,
    exp: current.exp + earnedExp,
    unlockedSkills: [...current.unlockedSkills],
    inventory: { ...current.inventory },
    characterCounts: { ...current.characterCounts },
    ownedCharacterIds: [...current.ownedCharacterIds],
    partyIds: [...current.partyIds],
  };
  const unlockedSkills: string[] = [];
  let levelsGained = 0;

  while (player.exp >= player.expToNext) {
    player.exp -= player.expToNext;
    player.level += 1;
    player.maxHp += LEVEL_UP_GROWTH.maxHp;
    player.maxMp += LEVEL_UP_GROWTH.maxMp;
    player.attack += LEVEL_UP_GROWTH.attack;
    player.defense += LEVEL_UP_GROWTH.defense;
    player.expToNext += 12;
    levelsGained += 1;

    for (const [skill, unlockLevel] of SKILL_IDS.map(
      (id) => [id, SKILLS[id].unlockLevel] as const,
    )) {
      if (
        player.level >= unlockLevel &&
        !player.unlockedSkills.includes(skill)
      ) {
        player.unlockedSkills.push(skill);
        unlockedSkills.push(skill);
      }
    }
  }

  if (earnedItem) player.inventory[earnedItem] += 1;

  return { player, earnedExp, levelsGained, unlockedSkills, earnedItem };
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

/**
 * ガチャを1回または10回引き、ゴールド消費＆キャラクター所持数を更新する
 */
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

/**
 * パーティ編成を更新した新しい PlayerState を返す（最大4人・最低1人）
 */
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
 * 現在のパーティメンバーの実体データ配列を取得する
 * （"hero" は PlayerState の最新成長ステータスと習得スキルを反映）
 */
export function getPartyMembers(player: PlayerState): CharacterDefinition[] {
  return player.partyIds.map((id) => {
    const base = CHARACTERS[id] ?? CHARACTERS.hero;
    if (id === "hero") {
      return {
        ...base,
        maxHp: player.maxHp,
        maxMp: player.maxMp,
        attack: player.attack,
        defense: player.defense,
        skills: player.unlockedSkills.filter((s): s is SkillId =>
          SKILL_IDS.includes(s as SkillId),
        ),
      };
    }
    return base;
  });
}

function freshPlayer(): PlayerState {
  const counts = defaultCharacterCounts();
  return {
    ...DEFAULT_PLAYER,
    unlockedSkills: [],
    inventory: { ...DEFAULT_PLAYER.inventory },
    characterCounts: counts,
    ownedCharacterIds: deriveOwnedIds(counts),
    partyIds: ["hero"],
  };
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
    // 勇者は常に最低1体所持している状態を保証
    if ((mergedCounts.hero ?? 0) < 1) {
      mergedCounts.hero = 1;
    }
    const ownedIds = deriveOwnedIds(mergedCounts);

    const validParty = Array.isArray(parsed.partyIds)
      ? parsed.partyIds
          .filter((id): id is CharacterId => ownedIds.includes(id))
          .slice(0, 4)
      : ["hero" as CharacterId];

    cachedPlayer = {
      ...freshPlayer(),
      ...parsed,
      // 旧セーブの "fire" は "boa" に置き換える
      unlockedSkills: [
        ...new Set(
          (parsed.unlockedSkills ?? []).map((s) => (s === "fire" ? "boa" : s)),
        ),
      ],
      inventory: { ...DEFAULT_PLAYER.inventory, ...parsed.inventory },
      characterCounts: mergedCounts,
      ownedCharacterIds: ownedIds,
      partyIds: validParty.length > 0 ? validParty : ["hero"],
    };
  } catch {
    cachedPlayer = freshPlayer();
  }
  return cachedPlayer;
}

export function savePlayer(player: PlayerState): void {
  const value = JSON.stringify(player);
  cachedValue = value;
  cachedPlayer = player;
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
