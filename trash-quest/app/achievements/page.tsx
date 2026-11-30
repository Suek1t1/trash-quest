"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  evaluateAchievements,
  type AchievementDefinition,
  type AchievementStatus,
} from "@/lib/achievements";
import { claimAchievement, savePlayer } from "@/lib/player";
import { usePlayer } from "@/lib/use-player";

type CategoryFilter = "すべて" | AchievementDefinition["category"];

const CATEGORIES: CategoryFilter[] = [
  "すべて",
  "育成",
  "掃除",
  "冒険",
  "ガチャ",
];

export default function AchievementsPage() {
  const player = usePlayer();
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("すべて");
  const [toastMessage, setToastMessage] = useState("");

  const statuses = useMemo(() => evaluateAchievements(player), [player]);

  const claimableCount = useMemo(
    () => statuses.filter((s) => s.isCompleted && !s.isClaimed).length,
    [statuses],
  );
  const claimedCount = useMemo(
    () => statuses.filter((s) => s.isClaimed).length,
    [statuses],
  );

  const filteredStatuses = useMemo(() => {
    const list =
      selectedCategory === "すべて"
        ? statuses
        : statuses.filter((s) => s.category === selectedCategory);

    // 「受取可能」＞「進行中」＞「受取済み」の順に並べて押しやすくする
    return [...list].sort((a, b) => {
      const rank = (item: AchievementStatus) => {
        if (item.isCompleted && !item.isClaimed) return 0;
        if (!item.isClaimed) return 1;
        return 2;
      };
      return rank(a) - rank(b);
    });
  }, [statuses, selectedCategory]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(""), 2400);
  };

  const handleClaim = (item: AchievementStatus) => {
    if (!item.isCompleted || item.isClaimed) return;
    const updated = claimAchievement(player, item.id);
    if (!updated) return;

    savePlayer(updated);
    showToast(
      `🎉「${item.title}」報酬受取！ +${item.reward.gold}G / 💎+${item.reward.enhanceMaterials}`,
    );
  };

  return (
    <div style={styles.container}>
      {/* 上部ヘッダー */}
      <header style={styles.header}>
        <Link href="/home" style={styles.homeButton}>
          🏠 ホーム
        </Link>
        <div style={styles.headerCenter}>
          <div style={styles.title}>実績・ミッション</div>
          <div style={styles.summaryText}>
            達成済み {claimedCount} / {statuses.length}
            {claimableCount > 0 && (
              <span style={styles.claimableHighlight}>
                {" "}
                （受取可能 {claimableCount}件）
              </span>
            )}
          </div>
        </div>
        <div style={styles.goldBadge}>
          <img src="/img/gold.png" alt="G" style={styles.goldIcon} />
          <span>{player.gold}</span>
        </div>
      </header>

      {toastMessage && <div style={styles.toast}>{toastMessage}</div>}

      {/* カテゴリタブ */}
      <nav style={styles.tabBar} aria-label="実績カテゴリ">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          const badgeNum =
            category === "すべて"
              ? claimableCount
              : statuses.filter(
                  (s) => s.category === category && s.isCompleted && !s.isClaimed,
                ).length;

          return (
            <button
              key={category}
              type="button"
              style={{
                ...styles.tabButton,
                backgroundColor: active ? "#e6b800" : "#1c223b",
                color: active ? "#111" : "#d8dcf0",
                borderColor: active ? "#fff" : "#3d4670",
              }}
              onClick={() => setSelectedCategory(category)}
            >
              <span>{category}</span>
              {badgeNum > 0 && <span style={styles.tabBadge}>{badgeNum}</span>}
            </button>
          );
        })}
      </nav>

      {/* 実績カード一覧 */}
      <main style={styles.list}>
        {filteredStatuses.map((item) => {
          const progressPct = Math.min(
            100,
            Math.round((item.current / item.target) * 100),
          );
          const canClaim = item.isCompleted && !item.isClaimed;

          return (
            <article
              key={item.id}
              style={{
                ...styles.card,
                borderColor: canClaim
                  ? "#ffe066"
                  : item.isClaimed
                    ? "#353b54"
                    : "#465282",
                opacity: item.isClaimed ? 0.65 : 1,
                boxShadow: canClaim
                  ? "0 0 14px rgba(255, 224, 102, 0.28)"
                  : "none",
              }}
            >
              <div style={styles.cardTop}>
                <span style={styles.categoryTag}>{item.category}</span>
                <strong style={styles.cardTitle}>{item.title}</strong>
              </div>

              <p style={styles.cardDesc}>{item.description}</p>

              {/* 進捗ゲージ */}
              <div style={styles.progressRow}>
                <div style={styles.progressTrack}>
                  <div
                    style={{
                      ...styles.progressFill,
                      width: `${progressPct}%`,
                      background: item.isCompleted
                        ? "linear-gradient(90deg, #4cd97b, #ffe066)"
                        : "linear-gradient(90deg, #4da6ff, #80d8ff)",
                    }}
                  />
                </div>
                <span style={styles.progressText}>
                  {item.current} / {item.target}
                </span>
              </div>

              {/* 報酬＆受取ボタン */}
              <div style={styles.cardBottom}>
                <div style={styles.rewardChips}>
                  <span style={styles.chipGold}>+{item.reward.gold} G</span>
                  <span style={styles.chipMat}>
                    💎 +{item.reward.enhanceMaterials}
                  </span>
                  <span style={styles.chipExp}>
                    Rank EXP +{item.reward.playerExp}
                  </span>
                </div>

                {item.isClaimed ? (
                  <span style={styles.claimedBadge}>受取済み</span>
                ) : canClaim ? (
                  <button
                    type="button"
                    style={styles.claimButton}
                    onClick={() => handleClaim(item)}
                  >
                    受け取る！
                  </button>
                ) : (
                  <span style={styles.inProgressText}>進行中</span>
                )}
              </div>
            </article>
          );
        })}
      </main>
    </div>
  );
}

const styles = {
  container: {
    position: "relative" as const,
    display: "flex",
    flexDirection: "column" as const,
    width: "100%",
    maxWidth: "420px",
    height: "100vh",
    margin: "0 auto",
    backgroundColor: "#101322",
    color: "#fff",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    padding: "12px 14px",
    backgroundColor: "#191f38",
    borderBottom: "2px solid #e6b800",
  },
  homeButton: {
    backgroundColor: "#2b3254",
    color: "#fff",
    textDecoration: "none",
    fontSize: "12px",
    fontWeight: "bold",
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #fff",
    whiteSpace: "nowrap" as const,
  },
  headerCenter: {
    textAlign: "center" as const,
    flex: 1,
  },
  title: {
    fontSize: "16px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  summaryText: {
    fontSize: "11px",
    color: "#c8cee8",
    marginTop: "2px",
  },
  claimableHighlight: {
    color: "#7cf6a3",
    fontWeight: "bold",
  },
  goldBadge: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    backgroundColor: "rgba(0,0,0,0.45)",
    border: "1px solid #d4af37",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "12px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  goldIcon: {
    width: "16px",
    height: "16px",
    objectFit: "contain" as const,
  },
  toast: {
    position: "absolute" as const,
    top: "64px",
    left: "50%",
    transform: "translateX(-50%)",
    backgroundColor: "rgba(15, 23, 42, 0.95)",
    color: "#7cf6a3",
    border: "1px solid #7cf6a3",
    padding: "7px 14px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: "bold",
    zIndex: 50,
    whiteSpace: "nowrap" as const,
    boxShadow: "0 4px 14px rgba(0,0,0,0.5)",
  },
  tabBar: {
    display: "flex",
    gap: "6px",
    padding: "10px 12px",
    backgroundColor: "#14182c",
    borderBottom: "1px solid #2b3358",
    overflowX: "auto" as const,
  },
  tabButton: {
    position: "relative" as const,
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "6px 10px",
    borderRadius: "999px",
    border: "1px solid #3d4670",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
  },
  tabBadge: {
    backgroundColor: "#ff4757",
    color: "#fff",
    fontSize: "10px",
    fontWeight: "bold",
    padding: "1px 5px",
    borderRadius: "999px",
  },
  list: {
    flex: 1,
    overflowY: "auto" as const,
    padding: "12px 14px 24px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "10px",
  },
  card: {
    backgroundColor: "#181d36",
    border: "2px solid #465282",
    borderRadius: "12px",
    padding: "12px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  },
  cardTop: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  categoryTag: {
    fontSize: "10px",
    fontWeight: "bold",
    padding: "2px 7px",
    borderRadius: "4px",
    backgroundColor: "#2a335c",
    color: "#9ef0ff",
  },
  cardTitle: {
    fontSize: "15px",
    color: "#fff",
  },
  cardDesc: {
    margin: 0,
    fontSize: "12px",
    color: "#c5cbe3",
  },
  progressRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  progressTrack: {
    flex: 1,
    height: "9px",
    backgroundColor: "#0b0e1a",
    borderRadius: "999px",
    overflow: "hidden",
    border: "1px solid #39436e",
  },
  progressFill: {
    height: "100%",
    borderRadius: "999px",
    transition: "width 0.3s ease",
  },
  progressText: {
    fontSize: "12px",
    fontWeight: "bold",
    color: "#e2e6f5",
    minWidth: "46px",
    textAlign: "right" as const,
  },
  cardBottom: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    marginTop: "2px",
  },
  rewardChips: {
    display: "flex",
    flexWrap: "wrap" as const,
    gap: "5px",
  },
  chipGold: {
    fontSize: "11px",
    fontWeight: "bold",
    color: "#ffe066",
    backgroundColor: "rgba(255, 224, 102, 0.14)",
    border: "1px solid rgba(255, 224, 102, 0.4)",
    padding: "2px 6px",
    borderRadius: "6px",
  },
  chipMat: {
    fontSize: "11px",
    fontWeight: "bold",
    color: "#9ef0ff",
    backgroundColor: "rgba(158, 240, 255, 0.12)",
    border: "1px solid rgba(158, 240, 255, 0.35)",
    padding: "2px 6px",
    borderRadius: "6px",
  },
  chipExp: {
    fontSize: "11px",
    fontWeight: "bold",
    color: "#c3b1ff",
    backgroundColor: "rgba(195, 177, 255, 0.12)",
    border: "1px solid rgba(195, 177, 255, 0.35)",
    padding: "2px 6px",
    borderRadius: "6px",
  },
  claimButton: {
    padding: "7px 12px",
    borderRadius: "8px",
    border: "1px solid #fff",
    background: "linear-gradient(135deg, #f59f00 0%, #ffd43b 100%)",
    color: "#111",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
  },
  claimedBadge: {
    fontSize: "11px",
    fontWeight: "bold",
    color: "#8b93b5",
    backgroundColor: "rgba(255,255,255,0.06)",
    padding: "5px 9px",
    borderRadius: "6px",
    whiteSpace: "nowrap" as const,
  },
  inProgressText: {
    fontSize: "11px",
    color: "#8c96bd",
    whiteSpace: "nowrap" as const,
  },
};
