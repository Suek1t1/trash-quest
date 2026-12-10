import { addPlayerExp, type PlayerState } from "./player";
import type { AchievementMaster } from "./use-game-data";

export interface EvaluatedAchievement {
  id: string;
  category: string;
  title: string;
  rewardGold: number;
  rewardMaterials: number;
  rewardPlayerExp: number;
  progress: number;
  target: number;
  isCompleted: boolean;
  isClaimed: boolean;
}

function getProgressValue(player: PlayerState, category: string): number {
  switch (category) {
    case "clean":
    case "cleanup":
    case "totalCleanups":
      return player.stats.totalCleanups;
    case "trash":
    case "totalTrashCollected":
      return player.stats.totalTrashCollected;
    case "gacha":
    case "totalGachaPulls":
      return player.stats.totalGachaPulls;
    case "enhance":
    case "totalEnhancements":
      return player.stats.totalEnhancements;
    case "floor":
    case "rpg":
    case "stage":
    case "highestFloor":
      return player.highestFloor;
    case "character":
    case "collection":
    case "ownedCharacters":
      return player.ownedCharacterIds.length;
    default:
      return 0;
  }
}

export function evaluateAchievements(
  player: PlayerState,
  masters: AchievementMaster[] = [],
): EvaluatedAchievement[] {
  return masters.map((m) => {
    const progress = getProgressValue(player, m.category);
    const isCompleted = progress >= m.target;
    const isClaimed = player.claimedAchievementIds.includes(m.achievement_id);

    return {
      id: m.achievement_id,
      category: m.category,
      title: m.title,
      rewardGold: m.reward_gold,
      rewardMaterials: m.reward_materials,
      rewardPlayerExp: m.reward_player_exp,
      progress,
      target: m.target,
      isCompleted,
      isClaimed,
    };
  });
}

export function claimAchievement(
  player: PlayerState,
  achievement: EvaluatedAchievement,
): PlayerState | null {
  if (!achievement.isCompleted || achievement.isClaimed) return null;
  const withExp = addPlayerExp(player, achievement.rewardPlayerExp);
  return {
    ...withExp,
    gold: withExp.gold + achievement.rewardGold,
    enhanceMaterials: withExp.enhanceMaterials + achievement.rewardMaterials,
    claimedAchievementIds: [...withExp.claimedAchievementIds, achievement.id],
  };
}