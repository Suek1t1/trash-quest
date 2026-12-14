"use client";

import { useCallback, useEffect, useState } from "react";
import { getItemImageUrl } from "./item-image";
import { supabase } from "./supabase";

export interface CharacterMaster {
  character_id: string;
  name: string;
  image_url: string;
  base_max_hp: number;
  base_max_mp: number;
  base_attack: number;
  base_defense: number;
  skills: string[];
}

export interface SkillMaster {
  skill_id: string;
  name: string;
  mp_cost: number;
  power: number;
  unlock_level: number;
}

export interface ItemMaster {
  item_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  heal_hp: number;
  heal_mp: number;
}

export interface GachaPoolEntry {
  character_id: string;
  weight: number;
}

export interface GachaMaster {
  gacha_id: string;
  name: string;
  single_cost: number;
  multi_cost: number;
  is_active: boolean;
  sort_order: number;
  image_url: string;
  pools: GachaPoolEntry[];
}

export interface EnemyMaster {
  enemy_id: string;
  name: string;
  image_url: string;
  base_max_hp: number;
  base_attack: number;
  base_defense: number;
}

export interface StageBattleEntry {
  id: string;
  stage_id: string;
  battle_order: number;
  enemy_id: string;
  enemy_level: number;
  enemy: EnemyMaster | null;
}

export interface StageMaster {
  stage_id: string;
  chapter: number;
  stage_number: number;
  name: string;
  battles: StageBattleEntry[];
}

export interface AchievementMaster {
  achievement_id: string;
  category: string;
  title: string;
  target: number;
  reward_gold: number;
  reward_materials: number;
  reward_player_exp: number;
}

export interface EventBannerMaster {
  banner_id: string;
  title: string;
  image_url: string;
  href: string;
  is_active: boolean;
}

export interface GameData {
  characters: Record<string, CharacterMaster>;
  characterList: CharacterMaster[];
  skills: Record<string, SkillMaster>;
  items: Record<string, ItemMaster>;
  itemList: ItemMaster[];
  enemies: Record<string, EnemyMaster>;
  gachas: GachaMaster[];
  stages: StageMaster[];
  achievements: AchievementMaster[];
  banners: EventBannerMaster[];
}

let cachedGameData: GameData | null = null;
let fetchPromise: Promise<GameData> | null = null;

export function clearGameDataCache(): void {
  cachedGameData = null;
  fetchPromise = null;
}

export async function fetchGameData(forceRefresh = false): Promise<GameData> {
  if (forceRefresh) {
    clearGameDataCache();
  }
  if (cachedGameData) return cachedGameData;
  if (fetchPromise) return fetchPromise;

  fetchPromise = (async () => {
    try {
      const [
        charRes,
        charSkillRes,
        skillRes,
        itemRes,
        enemyRes,
        stageRes,
        battleRes,
        achRes,
        gachaRes,
        poolRes,
        bannerRes,
      ] = await Promise.all([
        supabase.from("characters").select("*"),
        supabase.from("character_skills").select("*"),
        supabase.from("skills").select("*"),
        supabase.from("items").select("*"),
        supabase.from("enemies").select("*"),
        supabase
          .from("stages")
          .select("*")
          .order("chapter", { ascending: true })
          .order("stage_number", { ascending: true }),
        supabase
          .from("stage_battles")
          .select("*")
          .order("battle_order", { ascending: true }),
        supabase.from("achievements").select("*"),
        supabase
          .from("gachas")
          .select("*")
          .order("sort_order", { ascending: true }),
        supabase.from("gacha_pools").select("*"),
        supabase.from("event_banners").select("*"),
      ]);

      const queryChecks: [string, { message: string } | null][] = [
        ["characters", charRes.error],
        ["character_skills", charSkillRes.error],
        ["skills", skillRes.error],
        ["items", itemRes.error],
        ["enemies", enemyRes.error],
        ["stages", stageRes.error],
        ["stage_battles", battleRes.error],
        ["achievements", achRes.error],
        ["gachas", gachaRes.error],
        ["gacha_pools", poolRes.error],
        ["event_banners", bannerRes.error],
      ];

      for (const [tableName, err] of queryChecks) {
        if (err) {
          throw new Error(
            `マスタデータ(${tableName})の取得に失敗しました: ${err.message}`,
          );
        }
      }

      const skills: Record<string, SkillMaster> = {};
      for (const row of skillRes.data ?? []) {
        skills[row.skill_id] = {
          skill_id: row.skill_id,
          name: row.name,
          mp_cost: row.mp_cost,
          power: row.power,
          unlock_level: row.unlock_level ?? 1,
        };
      }

      const charSkillMap: Record<string, string[]> = {};
      for (const row of charSkillRes.data ?? []) {
        if (!charSkillMap[row.character_id]) charSkillMap[row.character_id] = [];
        charSkillMap[row.character_id].push(row.skill_id);
      }

      const characters: Record<string, CharacterMaster> = {};
      const characterList: CharacterMaster[] = [];
      for (const row of charRes.data ?? []) {
        const master: CharacterMaster = {
          character_id: row.character_id,
          name: row.name,
          image_url: row.image_url,
          base_max_hp: row.base_max_hp,
          base_max_mp: row.base_max_mp,
          base_attack: row.base_attack,
          base_defense: row.base_defense,
          skills: charSkillMap[row.character_id] ?? [],
        };
        characters[row.character_id] = master;
        characterList.push(master);
      }

      const items: Record<string, ItemMaster> = {};
      const itemList: ItemMaster[] = [];
      for (const row of itemRes.data ?? []) {
        const master: ItemMaster = {
          item_id: row.item_id,
          name: row.name,
          description: row.description,
          price: row.price ?? 0,
          image_url: getItemImageUrl(row.image_url),
          heal_hp: row.heal_hp ?? 0,
          heal_mp: row.heal_mp ?? 0,
        };
        items[row.item_id] = master;
        itemList.push(master);
      }

      const enemies: Record<string, EnemyMaster> = {};
      for (const row of enemyRes.data ?? []) {
        enemies[row.enemy_id] = {
          enemy_id: row.enemy_id,
          name: row.name,
          image_url: row.image_url,
          base_max_hp: row.base_max_hp,
          base_attack: row.base_attack,
          base_defense: row.base_defense,
        };
      }

      const battlesByStage: Record<string, StageBattleEntry[]> = {};
      for (const row of battleRes.data ?? []) {
        if (!battlesByStage[row.stage_id]) battlesByStage[row.stage_id] = [];
        battlesByStage[row.stage_id].push({
          id: row.id,
          stage_id: row.stage_id,
          battle_order: row.battle_order,
          enemy_id: row.enemy_id,
          enemy_level: row.enemy_level ?? 1,
          enemy: enemies[row.enemy_id] ?? null,
        });
      }

      const stages: StageMaster[] = (stageRes.data ?? []).map((row) => ({
        stage_id: row.stage_id,
        chapter: row.chapter,
        stage_number: row.stage_number,
        name: row.name,
        battles: battlesByStage[row.stage_id] ?? [],
      }));

      const achievements: AchievementMaster[] = (achRes.data ?? []).map(
        (row) => ({
          achievement_id: row.achievement_id,
          category: row.category,
          title: row.title,
          target: row.target,
          reward_gold: row.reward_gold ?? 0,
          reward_materials: row.reward_materials ?? 0,
          reward_player_exp: row.reward_player_exp ?? 0,
        }),
      );

      const poolsByGacha: Record<string, GachaPoolEntry[]> = {};
      for (const row of poolRes.data ?? []) {
        if (!poolsByGacha[row.gacha_id]) poolsByGacha[row.gacha_id] = [];
        poolsByGacha[row.gacha_id].push({
          character_id: row.character_id,
          weight: row.weight ?? 1,
        });
      }

      const gachas: GachaMaster[] = (gachaRes.data ?? [])
        .filter((row) => row.is_active)
        .map((row) => ({
          gacha_id: row.gacha_id,
          name: row.name,
          single_cost: row.single_cost,
          multi_cost: row.multi_cost,
          is_active: row.is_active,
          sort_order: row.sort_order ?? 0,
          image_url: row.image_url ?? "",
          pools: poolsByGacha[row.gacha_id] ?? [],
        }));

      const banners: EventBannerMaster[] = (bannerRes.data ?? [])
        .filter((row) => row.is_active)
        .map((row) => ({
          banner_id: row.banner_id,
          title: row.title,
          image_url: row.image_url,
          href: row.href,
          is_active: row.is_active,
        }));

      cachedGameData = {
        characters,
        characterList,
        skills,
        items,
        itemList,
        enemies,
        gachas,
        stages,
        achievements,
        banners,
      };
      return cachedGameData;
    } catch (err) {
      // 失敗時はキャッシュせず、次回呼び出しで再取得できるようにする
      fetchPromise = null;
      throw err;
    }
  })();

  return fetchPromise;
}

export function useGameData() {
  const [data, setData] = useState<GameData | null>(cachedGameData);
  const [loading, setLoading] = useState<boolean>(!cachedGameData);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const loaded = await fetchGameData(forceRefresh);
      setData(loaded);
    } catch (err) {
      const normalized =
        err instanceof Error ? err : new Error("マスタデータの取得に失敗しました");
      console.error("[useGameData]", normalized);
      setError(normalized);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (cachedGameData) {
      setData(cachedGameData);
      setLoading(false);
      return;
    }
    fetchGameData()
      .then((loaded) => {
        if (!active) return;
        setData(loaded);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        const normalized =
          err instanceof Error
            ? err
            : new Error("マスタデータの取得に失敗しました");
        console.error("[useGameData]", normalized);
        setError(normalized);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refetch = useCallback(() => load(true), [load]);

  return { data, loading, error, refetch };
}
