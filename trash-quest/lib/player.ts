import { getCurrentUserId, supabase } from "./supabase";
import {
  fetchGameData,
  type CharacterMaster,
  type GameData,
} from "./use-game-data";

export interface PlayerStats {
  totalCleanups: number;
  totalTrashCollected: number;
  totalGachaPulls: number;
  totalEnhancements: number;
}

export interface PlayerState {
  playerName: string;
  favoritePlayerCharacterId: string | null;
  playerLevel: number;
  playerExp: number;
  playerExpToNext: number;
  gold: number;
  enhanceMaterials: number;
  highestFloor: number;
  ownedCharacterIds: string[];
  partyIds: string[];
  characterLevels: Record<string, number>;
  characterExps: Record<string, number>;
  characterCounts: Record<string, number>;
  characterRowIds: Record<string, string>;
  inventory: Record<string, number>;
  claimedAchievementIds: string[];
  stats: PlayerStats;
}

export interface CharacterComputedStats {
  id: string;
  name: string;
  image: string;
  level: number;
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  skills: string[];
}

const LOCAL_CACHE_KEY = "trash_quest_player_cache_v3";
const PENDING_SYNC_KEY = "trash_quest_player_pending_sync_v1";
const PLAYER_UPDATED_EVENT = "trash-quest:player-updated";
const PLAYER_SAVE_ERROR_EVENT = "trash-quest:player-save-error";

export const INITIAL_PLAYER: PlayerState = {
  playerName: "冒険者",
  favoritePlayerCharacterId: null,
  playerLevel: 1,
  playerExp: 0,
  playerExpToNext: 100,
  gold: 500,
  enhanceMaterials: 5,
  highestFloor: 1,
  ownedCharacterIds: [],
  partyIds: [],
  characterLevels: {},
  characterExps: {},
  characterCounts: {},
  characterRowIds: {},
  inventory: {},
  claimedAchievementIds: [],
  stats: {
    totalCleanups: 0,
    totalTrashCollected: 0,
    totalGachaPulls: 0,
    totalEnhancements: 0,
  },
};

function calcExpToNext(level: number): number {
  return Math.round(100 * Math.pow(1.25, Math.max(0, level - 1)));
}

function throwIfError(
  error: { message: string } | null | undefined,
  context: string,
): void {
  if (error) {
    throw new Error(`${context}: ${error.message}`);
  }
}

export function hasPendingPlayerSync(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(PENDING_SYNC_KEY) === "1";
}

export function loadPlayer(): PlayerState {
  if (typeof window === "undefined") return INITIAL_PLAYER;
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return INITIAL_PLAYER;
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    return {
      ...INITIAL_PLAYER,
      ...parsed,
      stats: { ...INITIAL_PLAYER.stats, ...(parsed.stats ?? {}) },
    };
  } catch {
    return INITIAL_PLAYER;
  }
}

async function fetchPlayerRow(playerId: string) {
  const { data, error } = await supabase
    .from("players")
    .select("player_name, player_level, player_exp, favorite_player_character_id")
    .eq("player_id", playerId)
    .maybeSingle();
  throwIfError(error, "プレイヤー情報の取得に失敗しました");
  return data;
}

export async function syncPlayerFromDb(): Promise<PlayerState> {
  const playerId = await getCurrentUserId();
  let playerRow = await fetchPlayerRow(playerId);

  if (!playerRow) {
    const gameData = await fetchGameData();
    const { error } = await supabase.rpc("initialize_player", {
      p_player_id: playerId,
      p_starter_character_id: gameData.characterList[0]?.character_id ?? null,
    });
    throwIfError(error, "初期プレイヤーの作成に失敗しました");

    // 自分の作成結果と、先行リクエストの作成結果を同じ経路で読み込む。
    playerRow = await fetchPlayerRow(playerId);
    if (!playerRow) {
      throw new Error("初期プレイヤーを取得できませんでした");
    }
  }

  // 既存プレイヤーデータを5テーブルから並列取得
  const [walletRes, statsRes, charsRes, invRes, achRes] = await Promise.all([
    supabase
      .from("player_wallets")
      .select("*")
      .eq("player_id", playerId)
      .maybeSingle(),
    supabase
      .from("player_stats")
      .select("*")
      .eq("player_id", playerId)
      .maybeSingle(),
    supabase
      .from("player_characters")
      .select("*")
      .eq("player_id", playerId),
    supabase
      .from("player_inventory")
      .select("*")
      .eq("player_id", playerId),
    supabase
      .from("player_achievements")
      .select("*")
      .eq("player_id", playerId),
  ]);

  throwIfError(walletRes.error, "ウォレット情報の取得に失敗しました");
  throwIfError(statsRes.error, "統計情報の取得に失敗しました");
  throwIfError(charsRes.error, "所持キャラクター情報の取得に失敗しました");
  throwIfError(invRes.error, "インベントリ情報の取得に失敗しました");
  throwIfError(achRes.error, "実績情報の取得に失敗しました");

  const ownedCharacterIds: string[] = [];
  const characterLevels: Record<string, number> = {};
  const characterExps: Record<string, number> = {};
  const characterCounts: Record<string, number> = {};
  const characterRowIds: Record<string, string> = {};
  const partySlots: { slot: number; character_id: string }[] = [];

  for (const row of charsRes.data ?? []) {
    const cId = row.character_id;
    ownedCharacterIds.push(cId);
    characterLevels[cId] = row.level ?? 1;
    characterExps[cId] = row.exp ?? 0;
    characterCounts[cId] = row.count ?? 1;
    characterRowIds[cId] = row.id;
    if (row.party_slot != null) {
      partySlots.push({ slot: row.party_slot, character_id: cId });
    }
  }

  partySlots.sort((a, b) => a.slot - b.slot);
  const partyIds = partySlots.map((p) => p.character_id);
  if (partyIds.length === 0 && ownedCharacterIds.length > 0) {
    partyIds.push(ownedCharacterIds[0]);
  }

  const inventory: Record<string, number> = {};
  for (const row of invRes.data ?? []) {
    inventory[row.item_id] = row.quantity ?? 0;
  }

  const claimedAchievementIds = (achRes.data ?? []).map(
    (row) => row.achievement_id,
  );

  const level = playerRow.player_level ?? 1;

  const synced: PlayerState = {
    playerName: playerRow.player_name ?? "冒険者",
    favoritePlayerCharacterId: playerRow.favorite_player_character_id ?? null,
    playerLevel: level,
    playerExp: playerRow.player_exp ?? 0,
    playerExpToNext: calcExpToNext(level),
    gold: walletRes.data?.gold ?? 0,
    enhanceMaterials: walletRes.data?.enhance_materials ?? 0,
    highestFloor: statsRes.data?.highest_floor ?? 1,
    ownedCharacterIds,
    partyIds,
    characterLevels,
    characterExps,
    characterCounts,
    characterRowIds,
    inventory,
    claimedAchievementIds,
    stats: {
      totalCleanups: statsRes.data?.total_cleanups ?? 0,
      totalTrashCollected: statsRes.data?.total_trash_collected ?? 0,
      totalGachaPulls: statsRes.data?.total_gacha_pulls ?? 0,
      totalEnhancements: statsRes.data?.total_enhancements ?? 0,
    },
  };

  if (typeof window !== "undefined") {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(synced));
    window.localStorage.removeItem(PENDING_SYNC_KEY);
    window.dispatchEvent(new Event(PLAYER_UPDATED_EVENT));
  }
  return synced;
}

export async function persistPlayerToDb(next: PlayerState): Promise<void> {
  const playerId = await getCurrentUserId();

  const charactersPayload = next.ownedCharacterIds.map((charId) => {
    const slotIndex = next.partyIds.indexOf(charId);
    const partySlot = slotIndex >= 0 ? slotIndex + 1 : null;
    const rowId = next.characterRowIds[charId] ?? crypto.randomUUID();
    next.characterRowIds[charId] = rowId;

    return {
      id: rowId,
      character_id: charId,
      count: next.characterCounts[charId] ?? 1,
      level: next.characterLevels[charId] ?? 1,
      exp: next.characterExps[charId] ?? 0,
      party_slot: partySlot,
    };
  });

  const inventoryPayload = Object.entries(next.inventory).map(
    ([itemId, quantity]) => ({
      item_id: itemId,
      quantity,
    }),
  );

  const { error } = await supabase.rpc("save_player_state", {
    p_player_id: playerId,
    p_player_name: next.playerName,
    p_favorite_player_character_id: next.favoritePlayerCharacterId,
    p_player_level: next.playerLevel,
    p_player_exp: next.playerExp,
    p_gold: next.gold,
    p_enhance_materials: next.enhanceMaterials,
    p_highest_floor: next.highestFloor,
    p_total_cleanups: next.stats.totalCleanups,
    p_total_trash_collected: next.stats.totalTrashCollected,
    p_total_gacha_pulls: next.stats.totalGachaPulls,
    p_total_enhancements: next.stats.totalEnhancements,
    p_characters: charactersPayload,
    p_inventory: inventoryPayload,
    p_claimed_achievement_ids: next.claimedAchievementIds,
  });

  throwIfError(error, "プレイヤーデータのトランザクション保存に失敗しました");
}

export function savePlayer(next: PlayerState): void {
  // 新規獲得キャラの行IDをローカルキャッシュ保存前に確定させておく
  const normalized: PlayerState = {
    ...next,
    characterRowIds: { ...next.characterRowIds },
  };
  for (const charId of normalized.ownedCharacterIds) {
    if (!normalized.characterRowIds[charId]) {
      normalized.characterRowIds[charId] = crypto.randomUUID();
    }
  }

  if (typeof window !== "undefined") {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event(PLAYER_UPDATED_EVENT));
  }

  void persistPlayerToDb(normalized)
    .then(() => {
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(PENDING_SYNC_KEY);
      }
    })
    .catch((err) => {
      const normalizedErr =
        err instanceof Error
          ? err
          : new Error("セーブデータのDB保存に失敗しました");
      console.error("[savePlayer] DB同期エラー:", normalizedErr);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(PENDING_SYNC_KEY, "1");
        window.dispatchEvent(
          new CustomEvent(PLAYER_SAVE_ERROR_EVENT, { detail: normalizedErr }),
        );
      }
    });
}

export function getCharacterStats(
  player: PlayerState,
  characterId: string,
  gameData?: GameData | null,
): CharacterComputedStats {
  const master: CharacterMaster | undefined = gameData?.characters[characterId];
  const level = Math.max(1, player.characterLevels[characterId] ?? 1);
  const duplicates = Math.max(0, (player.characterCounts[characterId] ?? 1) - 1);
  const growth = 1 + (level - 1) * 0.14 + duplicates * 0.05;

  const baseHp = master?.base_max_hp ?? 100;
  const baseMp = master?.base_max_mp ?? 30;
  const baseAtk = master?.base_attack ?? 18;
  const baseDef = master?.base_defense ?? 10;

  const availableSkills = (master?.skills ?? []).filter((skillId) => {
    const unlockLv = gameData?.skills[skillId]?.unlock_level ?? 1;
    return level >= unlockLv;
  });

  return {
    id: characterId,
    name: master?.name ?? characterId,
    image: master?.image_url ?? `/img/${characterId}.png`,
    level,
    maxHp: Math.round(baseHp * growth),
    maxMp: Math.round(baseMp * growth),
    attack: Math.round(baseAtk * growth),
    defense: Math.round(baseDef * growth),
    skills: availableSkills,
  };
}

export function addPlayerExp(player: PlayerState, gainedExp: number): PlayerState {
  let level = player.playerLevel;
  let exp = player.playerExp + gainedExp;
  let toNext = calcExpToNext(level);

  while (exp >= toNext) {
    exp -= toNext;
    level += 1;
    toNext = calcExpToNext(level);
  }

  return {
    ...player,
    playerLevel: level,
    playerExp: exp,
    playerExpToNext: toNext,
  };
}

export function updatePartyIds(
  player: PlayerState,
  nextPartyIds: string[],
): PlayerState {
  const unique = Array.from(new Set(nextPartyIds)).slice(0, 4);
  return {
    ...player,
    partyIds:
      unique.length > 0
        ? unique
        : player.ownedCharacterIds.slice(0, 1),
  };
}

export function updatePlayerName(
  player: PlayerState,
  rawName: string,
): PlayerState {
  const trimmed = rawName.trim().slice(0, 12);
  return {
    ...player,
    playerName: trimmed || player.playerName,
  };
}

export function buyItem(
  player: PlayerState,
  itemId: string,
  price: number,
): PlayerState | null {
  if (player.gold < price) return null;
  return {
    ...player,
    gold: player.gold - price,
    inventory: {
      ...player.inventory,
      [itemId]: (player.inventory[itemId] ?? 0) + 1,
    },
  };
}

export { PLAYER_SAVE_ERROR_EVENT, PLAYER_UPDATED_EVENT };