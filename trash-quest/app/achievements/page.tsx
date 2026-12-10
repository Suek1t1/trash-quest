"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  claimAchievement,
  evaluateAchievements,
  type EvaluatedAchievement,
} from "@/lib/achievements";
import { savePlayer } from "@/lib/player";
import { useGameData } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";

export default function AchievementsPage() {
  const player = usePlayer();
  const { data: gameData, loading } = useGameData();
  const [toastMessage, setToastMessage] = useState<string>("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(""), 2400);
  };

  const list = useMemo(() => {
    const evaluated = evaluateAchievements(
      player,
      gameData?.achievements ?? [],
    );
    // 受取可能 → 進行中 → 受取済 の順に並べる
    return [...evaluated].sort((a, b) => {
      const score = (x: EvaluatedAchievement) =>
        x.isCompleted && !x.isClaimed ? 0 : !x.isCompleted ? 1 : 2;
      return score(a) - score(b);
    });
  }, [player, gameData?.achievements]);

  const handleClaim = (item: EvaluatedAchievement) => {
    const updated = claimAchievement(player, item);
    if (!updated) return;

    savePlayer(updated);
    showToast(`🎉 「${item.title}」の報酬を受け取りました！`);
  };

  const formatRewardLabel = (item: EvaluatedAchievement): string => {
    const parts: string[] = [];
    if (item.rewardGold > 0) parts.push(`💰 ${item.rewardGold}G`);
    if (item.rewardMaterials > 0) parts.push(`💎 素材×${item.rewardMaterials}`);
    if (item.rewardPlayerExp > 0) parts.push(`⭐ EXP+${item.rewardPlayerExp}`);
    return parts.length > 0 ? parts.join(" / ") : "報酬なし";
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <Link href="/home" style={styles.backButton}>
          ◀ ホーム
        </Link>
        <div style={styles.title}>ミッション・実績</div>
        <div style={{ width: "68px" }} />
      </header>

      {toastMessage && <div style={styles.toast}>{toastMessage}</div>}

      <main style={styles.content}>
        {loading ? (
          <div style={styles.emptyBox}>ミッションを読み込み中...</div>
        ) : list.length === 0 ? (
          <div style={styles.emptyBox}>ミッションが登録されていません</div>
        ) : (
          list.map((item) => {
            const pct = Math.min(
              100,
              Math.round((item.progress / Math.max(1, item.target)) * 100),
            );
            const canClaim = item.isCompleted && !item.isClaimed;

            return (
              <article
                key={item.id}
                style={{
                  ...styles.card,
                  borderColor: canClaim ? "#ffe066" : "#3c497a",
                  opacity: item.isClaimed ? 0.65 : 1,
                }}
              >
                <div style={styles.topRow}>
                  <strong style={styles.itemTitle}>{item.title}</strong>
                  <span style={styles.countText}>
                    {Math.min(item.progress, item.target)} / {item.target}
                  </span>
                </div>

                <div style={styles.barTrack}>
                  <div
                    style={{
                      ...styles.barFill,
                      width: `${pct}%`,
                      backgroundColor: item.isCompleted ? "#7cf6a3" : "#60a5fa",
                    }}
                  />
                </div>

                <div style={styles.bottomRow}>
                  <span style={styles.rewardText}>
                    {formatRewardLabel(item)}
                  </span>

                  <button
                    type="button"
                    disabled={!canClaim}
                    onClick={() => handleClaim(item)}
                    style={
                      item.isClaimed
                        ? styles.claimedBtn
                        : canClaim
                        ? styles.claimBtnActive
                        : styles.inProgressBtn
                    }
                  >
                    {item.isClaimed
                      ? "受取済"
                      : canClaim
                      ? "受け取る"
                      : "進行中"}
                  </button>
                </div>
              </article>
            );
          })
        )}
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
    maxWidth: "460px",
    minHeight: "100vh",
    margin: "0 auto",
    backgroundColor: "#111528",
    color: "#fff",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "12px 14px",
    backgroundColor: "#19203d",
    borderBottom: "2px solid #ffe066",
  },
  backButton: {
    color: "#fff",
    textDecoration: "none",
    fontSize: "12px",
    fontWeight: "bold",
    backgroundColor: "#2b345e",
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #8fa1d9",
  },
  title: {
    fontSize: "16px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  toast: {
    position: "fixed" as const,
    top: "64px",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 50,
    padding: "7px 16px",
    borderRadius: "999px",
    backgroundColor: "#1f3b2d",
    border: "1px solid #7cf6a3",
    color: "#7cf6a3",
    fontSize: "12px",
    fontWeight: "bold",
    whiteSpace: "nowrap" as const,
  },
  content: {
    padding: "14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "10px",
  },
  emptyBox: {
    textAlign: "center" as const,
    padding: "36px 16px",
    color: "#aab2d1",
    fontSize: "13px",
  },
  card: {
    backgroundColor: "#181f3b",
    border: "1.5px solid #3c497a",
    borderRadius: "12px",
    padding: "12px 14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  },
  topRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  },
  itemTitle: {
    fontSize: "14px",
    color: "#fff",
  },
  countText: {
    fontSize: "12px",
    fontWeight: "bold",
    color: "#9ef0ff",
    whiteSpace: "nowrap" as const,
  },
  barTrack: {
    height: "7px",
    borderRadius: "999px",
    backgroundColor: "#0c1020",
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    transition: "width 0.3s ease",
  },
  bottomRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    marginTop: "2px",
  },
  rewardText: {
    fontSize: "11px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  claimBtnActive: {
    padding: "6px 14px",
    borderRadius: "8px",
    border: "1px solid #fff",
    backgroundColor: "#ffe066",
    color: "#111",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  inProgressBtn: {
    padding: "6px 14px",
    borderRadius: "8px",
    border: "1px solid #4c5c96",
    backgroundColor: "#11162b",
    color: "#94a3b8",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "not-allowed",
  },
  claimedBtn: {
    padding: "6px 14px",
    borderRadius: "8px",
    border: "1px solid #3c497a",
    backgroundColor: "#252f59",
    color: "#7cf6a3",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "default",
  },
};