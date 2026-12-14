import assert from "node:assert/strict";
import test from "node:test";

import { drawItem, ITEM_IDS } from "./game.ts";
import {
  addPlayerExp,
  buyItem,
  getCharacterStats,
  INITIAL_PLAYER,
  updatePartyIds,
  updatePlayerName,
  type PlayerState,
} from "./player.ts";
import type { GameData } from "./use-game-data.ts";

const mockGameData: GameData = {
  characters: {
    hero: {
      character_id: "hero",
      name: "勇者",
      image_url: "/img/hero.png",
      base_max_hp: 100,
      base_max_mp: 30,
      base_attack: 20,
      base_defense: 10,
      skills: ["slash", "ultimate_slash"],
    },
  },
  characterList: [],
  skills: {
    slash: {
      skill_id: "slash",
      name: "スラッシュ",
      mp_cost: 5,
      power: 25,
      unlock_level: 1,
    },
    ultimate_slash: {
      skill_id: "ultimate_slash",
      name: "究極斬り",
      mp_cost: 15,
      power: 60,
      unlock_level: 5,
    },
  },
  items: {},
  itemList: [],
  enemies: {},
  gachas: [],
  stages: [],
  achievements: [],
  banners: [],
};

test("addPlayerExp levels up the player and recalculates next EXP threshold", () => {
  const updated = addPlayerExp(INITIAL_PLAYER, 150);

  assert.equal(updated.playerLevel, 2);
  assert.equal(updated.playerExp, 50);
  assert.equal(updated.playerExpToNext, 125);
});

test("getCharacterStats scales stats with level and duplicates and unlocks skills", () => {
  const lv1Stats = getCharacterStats(INITIAL_PLAYER, "hero", mockGameData);
  assert.equal(lv1Stats.level, 1);
  assert.equal(lv1Stats.maxHp, 100);
  assert.equal(lv1Stats.attack, 20);
  assert.deepEqual(lv1Stats.skills, ["slash"]);

  const poweredPlayer: PlayerState = {
    ...INITIAL_PLAYER,
    characterLevels: { hero: 6 },
    characterCounts: { hero: 3 },
  };
  const lv6Stats = getCharacterStats(poweredPlayer, "hero", mockGameData);

  assert.equal(lv6Stats.level, 6);
  assert.equal(lv6Stats.maxHp, 180);
  assert.equal(lv6Stats.maxMp, 54);
  assert.equal(lv6Stats.attack, 36);
  assert.equal(lv6Stats.defense, 18);
  assert.deepEqual(lv6Stats.skills, ["slash", "ultimate_slash"]);
});

test("updatePartyIds deduplicates, caps at 4 members, and falls back to first owned character", () => {
  const player: PlayerState = {
    ...INITIAL_PLAYER,
    ownedCharacterIds: ["c1", "c2", "c3", "c4", "c5"],
  };

  const updated = updatePartyIds(player, ["c1", "c1", "c2", "c3", "c4", "c5"]);
  assert.deepEqual(updated.partyIds, ["c1", "c2", "c3", "c4"]);

  const fallback = updatePartyIds(player, []);
  assert.deepEqual(fallback.partyIds, ["c1"]);
});

test("updatePlayerName trims whitespace, limits to 12 chars, and ignores blank input", () => {
  const renamed = updatePlayerName(INITIAL_PLAYER, "  とても長いプレイヤーの名前テスト  ");
  assert.equal(renamed.playerName, "とても長いプレイヤーの名");

  const unchanged = updatePlayerName(INITIAL_PLAYER, "   ");
  assert.equal(unchanged.playerName, INITIAL_PLAYER.playerName);
});

test("item draw covers every item from the first to the last", () => {
  assert.equal(drawItem(() => 0), "herb");
  assert.equal(drawItem(() => 0.999), ITEM_IDS[ITEM_IDS.length - 1]);
  assert.equal(
    new Set(ITEM_IDS.map((_, i) => drawItem(() => (i + 0.5) / ITEM_IDS.length)))
      .size,
    ITEM_IDS.length,
  );
});

test("buying an item spends gold and adds it to the inventory", () => {
  const purchased = buyItem(INITIAL_PLAYER, "potion", 250);

  assert.ok(purchased);
  assert.equal(purchased.gold, 250);
  assert.deepEqual(purchased.inventory, {
    ...INITIAL_PLAYER.inventory,
    potion: 1,
  });
});

test("an item cannot be bought without enough gold", () => {
  const player: PlayerState = { ...INITIAL_PLAYER, gold: 99 };

  assert.equal(buyItem(player, "herb", 100), null);
  assert.equal(player.gold, 99);
  assert.equal(player.inventory.herb ?? 0, 0);
});