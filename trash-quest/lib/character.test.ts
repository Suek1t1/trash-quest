import assert from "node:assert/strict";
import test from "node:test";

import { evaluateAchievements } from "./achievements.ts";
import { CHARACTER_IDS } from "./data/characters.ts";
import { calculateDamage, drawItem, FLOORS, ITEM_IDS } from "./game.ts";
import {
  applyQuestReward,
  buyItem,
  claimAchievement,
  DEFAULT_PLAYER,
  enhanceCharacter,
  type PlayerState,
} from "./player.ts";

const demoLevels = [
  ...Array(7).fill("lv1"),
  ...Array(14).fill("lv2"),
  ...Array(5).fill("lv3"),
  ...Array(2).fill("lv4"),
] as const;

test("the demo cleanup awards gold, enhance materials, player EXP, and updates stats", () => {
  const reward = applyQuestReward(DEFAULT_PLAYER, [...demoLevels], "potion");

  assert.equal(reward.earnedExp, 1775);
  assert.equal(reward.earnedGold, 710);
  assert.equal(reward.earnedMaterials, 18);
  assert.equal(reward.earnedPlayerExp, 177);
  assert.equal(reward.player.gold, 1661 + 710);
  assert.equal(reward.player.enhanceMaterials, 5 + 18);
  assert.equal(reward.player.playerLevel, 2);
  assert.equal(reward.player.stats.totalCleanups, 1);
  assert.equal(reward.player.stats.totalTrashCollected, 28);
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

test("achievement for raising 5 characters to level 100 awards 3000 gold", () => {
  const counts = { ...DEFAULT_PLAYER.characterCounts };
  const progress = { ...DEFAULT_PLAYER.characterProgress };

  // 5体のキャラクターを所持＆Lv100に設定
  CHARACTER_IDS.slice(0, 5).forEach((id) => {
    counts[id] = 1;
    progress[id] = { level: 100, exp: 0 };
  });

  const veteranPlayer: PlayerState = {
    ...DEFAULT_PLAYER,
    characterCounts: counts,
    characterProgress: progress,
    ownedCharacterIds: CHARACTER_IDS.slice(0, 5),
  };

  const beforeClaim = evaluateAchievements(veteranPlayer).find(
    (a) => a.id === "char_lv100_5",
  );
  assert.ok(beforeClaim);
  assert.equal(beforeClaim.isCompleted, true);
  assert.equal(beforeClaim.isClaimed, false);

  const afterClaim = claimAchievement(veteranPlayer, "char_lv100_5");
  assert.ok(afterClaim);
  assert.equal(afterClaim.gold, DEFAULT_PLAYER.gold + 3000);
  assert.ok(afterClaim.claimedAchievementIds.includes("char_lv100_5"));

  // 2重受け取りは不可
  assert.equal(claimAchievement(afterClaim, "char_lv100_5"), null);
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
