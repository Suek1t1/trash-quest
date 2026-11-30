import assert from "node:assert/strict";
import test from "node:test";

import { calculateDamage, drawItem, FLOORS, ITEM_IDS } from "./game.ts";
import {
  applyQuestReward,
  buyItem,
  DEFAULT_PLAYER,
  enhanceCharacter,
} from "./player.ts";

const demoLevels = [
  ...Array(7).fill("lv1"),
  ...Array(14).fill("lv2"),
  ...Array(5).fill("lv3"),
  ...Array(2).fill("lv4"),
] as const;

test("the demo cleanup awards gold, enhance materials, and an item", () => {
  const reward = applyQuestReward(DEFAULT_PLAYER, [...demoLevels], "potion");

  assert.equal(reward.earnedExp, 1775);
  assert.equal(reward.earnedGold, 710);
  assert.equal(reward.earnedMaterials, 18);
  assert.equal(reward.player.gold, 1661 + 710);
  assert.equal(reward.player.enhanceMaterials, 5 + 18);
  assert.equal(reward.player.inventory.potion, 1);
});

test("enhancing a character raises level and unlocks skills", () => {
  const withMaterials = { ...DEFAULT_PLAYER, enhanceMaterials: 20 };
  const enhanced = enhanceCharacter(withMaterials, "hero", 18);

  assert.ok(enhanced);
  assert.equal(enhanced.levelsGained, 12);
  assert.equal(enhanced.after.level, 13);
  assert.deepEqual(enhanced.unlockedSkills, ["boa"]);
  assert.equal(enhanced.player.enhanceMaterials, 2);
});

function winsWithoutItems(
  player: typeof DEFAULT_PLAYER,
  enemy: (typeof FLOORS)[number],
): boolean {
  const turnsToWin = Math.ceil(
    enemy.maxHp / calculateDamage(player.attack, enemy.defense),
  );
  const hitsToLose = Math.ceil(
    player.maxHp / calculateDamage(enemy.attack, player.defense),
  );
  return turnsToWin <= hitsToLose;
}

test("enhancing changes the reachable dungeon floor", () => {
  const withMaterials = { ...DEFAULT_PLAYER, enhanceMaterials: 20 };
  const enhanced = enhanceCharacter(withMaterials, "hero", 18)!.player;

  assert.equal(winsWithoutItems(DEFAULT_PLAYER, FLOORS[0]), false);
  assert.equal(winsWithoutItems(enhanced, FLOORS[0]), true);
  assert.equal(winsWithoutItems(enhanced, FLOORS[1]), true);
  assert.equal(winsWithoutItems(enhanced, FLOORS[2]), false);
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
  const purchased = buyItem(DEFAULT_PLAYER, "potion", 250);

  assert.ok(purchased);
  assert.equal(purchased.gold, 1411);
  assert.deepEqual(purchased.inventory, {
    ...DEFAULT_PLAYER.inventory,
    potion: 1,
  });
});

test("an item cannot be bought without enough gold", () => {
  const player = { ...DEFAULT_PLAYER, gold: 99 };

  assert.equal(buyItem(player, "herb", 100), null);
  assert.equal(player.gold, 99);
  assert.equal(player.inventory.herb, 0);
});
