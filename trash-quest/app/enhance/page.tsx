"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { getCharacterStats, savePlayer } from "@/lib/player";
import { useGameData } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";

import LevelUpResult, { type LevelResult } from "./level-up-result";

export default function EnhancePage() {
  const player = usePlayer();
  const { data: gameData, loading } = useGameData();

  const [selectedId, setSelectedId] = useState<string>("");
  const [notice, setNotice] = useState<string>("");
  const [levelUpResult, setLevelUpResult] = useState<LevelResult | null>(null);

  useEffect(() => {
    if (
      player.ownedCharacterIds.length > 0 &&
      !player.ownedCharacterIds.includes(selectedId)
    ) {
      setSelectedId(player.ownedCharacterIds[0]);
    }
  }, [player.ownedCharacterIds, selectedId]);

  const currentStats = useMemo(() => {
    if (!selectedId) return null;
    return getCharacterStats(player, selectedId, gameData);
  }, [player, selectedId, gameData]);

  const nextLevel = (currentStats?.level ?? 1) + 1;
  const requiredGold = (currentStats?.level ?? 1) * 100;
  const requiredMaterials = Math.max(1, Math.floor(nextLevel / 2));

  const nextPreviewStats = useMemo(() => {
    if (!selectedId) return null;
    const simulatedPlayer = {
      ...player,
      characterLevels: {
        ...player.characterLevels,
        [selectedId]: nextLevel,
      },
    };
    return getCharacterStats(simulatedPlayer, selectedId, gameData);
  }, [player, selectedId, nextLevel, gameData]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 2400);
  };

  const handleEnhance = () => {
    if (!selectedId || !currentStats) return;

    if (player.gold < requiredGold) {
      showNotice("⚠️ ゴールドが足りません！");
      return;
    }
    if (player.enhanceMaterials < requiredMaterials) {
      showNotice("⚠️ 強化素材（💎）が足りません！");
      return;
    }

    const updatedPlayer = {
      ...player,
      gold: player.gold - requiredGold,
      enhanceMaterials: player.enhanceMaterials - requiredMaterials,
      characterLevels: {
        ...player.characterLevels,
        [selectedId]: nextLevel,
      },
      stats: {
        ...player.stats,
        totalEnhancements: player.stats.totalEnhancements + 1,
      },
    };

    const afterStats = getCharacterStats(updatedPlayer, selectedId, gameData);
    savePlayer(updatedPlayer);

    setLevelUpResult({
      beforeStats: currentStats,
      afterStats,
      earnedExp: 100,
    });
  };

  if (levelUpResult) {
    return (
      <LevelUpResult
        result={levelUpResult}
        onComplete={() => setLevelUpResult(null)}
      />
    );
  }

  const canEnhance =
    Boolean(currentStats) &&
    player.gold >= requiredGold &&
    player.enhanceMaterials >= requiredMaterials;

  return (
    <div style={styles.container}>
      {/* 上部ヘッダー */}
      <header style={styles.header}>
        <Link href="/home" style={styles.backButton}>
          ◀ ホーム
        </Link>
        <div style={styles.title}>キャラクター強化</div>
        <div style={styles.currencyGroup}>
          <span style={styles.badge}>💰 {player.gold}</span>
          <span style={styles.badge}>💎 {player.enhanceMaterials}</span>
        </div>
      </header>

      {notice && <div style={styles.toast}>{notice}</div>}

      <main style={styles.content}>
        {loading ? (
          <div style={styles.emptyBox}>キャラクター情報を読み込み中...</div>
        ) : !currentStats ? (
          <div style={styles.emptyBox}>強化できるキャラクターがいません</div>
        ) : (
          <>
            {/* 選択中キャラクターのステータスカード */}
            <section style={styles.detailCard}>
              <div style={styles.heroRow}>
                <img
                  src={currentStats.image}
                  alt={currentStats.name}
                  style={styles.heroSprite}
                />
                <div style={styles.heroMeta}>
                  <h1 style={styles.heroName}>{currentStats.name}</h1>
                  <div style={styles.levelDiff}>
                    <span>Lv.{currentStats.level}</span>
                    <span style={styles.arrow}>▶</span>
                    <strong style={styles.nextLevelText}>
                      Lv.{nextLevel}
                    </strong>
                  </div>
                  <div style={styles.awakeningText}>
                    限界突破（所持数）: ×{player.characterCounts[selectedId] ?? 1}
                  </div>
                </div>
              </div>

              {/* ステータス比較グリッド */}
              {nextPreviewStats && (
                <div style={styles.statGrid}>
                  <div style={styles.statBox}>
                    <span style={styles.statLabel}>HP</span>
                    <strong>
                      {currentStats.maxHp}{" "}
                      <span style={styles.statUp}>
                        → {nextPreviewStats.maxHp}
                      </span>
                    </strong>
                  </div>
                  <div style={styles.statBox}>
                    <span style={styles.statLabel}>MP</span>
                    <strong>
                      {currentStats.maxMp}{" "}
                      <span style={styles.statUp}>
                        → {nextPreviewStats.maxMp}
                      </span>
                    </strong>
                  </div>
                  <div style={styles.statBox}>
                    <span style={styles.statLabel}>攻撃力</span>
                    <strong>
                      {currentStats.attack}{" "}
                      <span style={styles.statUp}>
                        → {nextPreviewStats.attack}
                      </span>
                    </strong>
                  </div>
                  <div style={styles.statBox}>
                    <span style={styles.statLabel}>防御力</span>
                    <strong>
                      {currentStats.defense}{" "}
                      <span style={styles.statUp}>
                        → {nextPreviewStats.defense}
                      </span>
                    </strong>
                  </div>
                </div>
              )}

              {/* 必要コスト ＆ 強化実行ボタン */}
              <div style={styles.costRow}>
                <span>
                  必要ゴールド:{" "}
                  <strong
                    style={{
                      color:
                        player.gold >= requiredGold ? "#ffe066" : "#ff6b6b",
                    }}
                  >
                    {requiredGold} G
                  </strong>
                </span>
                <span>
                  必要素材:{" "}
                  <strong
                    style={{
                      color:
                        player.enhanceMaterials >= requiredMaterials
                          ? "#7dd3fc"
                          : "#ff6b6b",
                    }}
                  >
                    💎 ×{requiredMaterials}
                  </strong>
                </span>
              </div>

              <button
                type="button"
                disabled={!canEnhance}
                onClick={handleEnhance}
                style={{
                  ...styles.enhanceBtn,
                  opacity: canEnhance ? 1 : 0.45,
                  cursor: canEnhance ? "pointer" : "not-allowed",
                }}
              >
                ✨ レベルアップ強化する
              </button>
            </section>

            {/* 所持キャラクター一覧 */}
            <section style={styles.rosterSection}>
              <h2 style={styles.rosterTitle}>所持キャラクター一覧</h2>
              <div style={styles.rosterGrid}>
                {player.ownedCharacterIds.map((charId) => {
                  const st = getCharacterStats(player, charId, gameData);
                  const isSelected = charId === selectedId;
                  return (
                    <button
                      key={charId}
                      type="button"
                      onClick={() => setSelectedId(charId)}
                      style={{
                        ...styles.rosterCard,
                        borderColor: isSelected ? "#ffe066" : "#3c497a",
                        backgroundColor: isSelected ? "#26315e" : "#151b33",
                      }}
                    >
                      <img
                        src={st.image}
                        alt={st.name}
                        style={styles.rosterSprite}
                      />
                      <span style={styles.rosterName}>{st.name}</span>
                      <span style={styles.rosterLv}>Lv.{st.level}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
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
    gap: "6px",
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
    whiteSpace: "nowrap" as const,
  },
  title: {
    fontSize: "15px",
    fontWeight: "bold",
    color: "#ffe066",
    whiteSpace: "nowrap" as const,
  },
  currencyGroup: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
  },
  badge: {
    padding: "3px 8px",
    borderRadius: "999px",
    backgroundColor: "#0e1326",
    border: "1px solid #4c5c96",
    fontSize: "11px",
    fontWeight: "bold",
    whiteSpace: "nowrap" as const,
  },
  toast: {
    position: "fixed" as const,
    top: "64px",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 50,
    padding: "7px 16px",
    borderRadius: "999px",
    backgroundColor: "#3b1822",
    border: "1px solid #ff6b6b",
    color: "#ffd6d6",
    fontSize: "12px",
    fontWeight: "bold",
    whiteSpace: "nowrap" as const,
  },
  content: {
    padding: "14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "14px",
  },
  emptyBox: {
    textAlign: "center" as const,
    padding: "40px 16px",
    color: "#aab2d1",
    fontSize: "13px",
  },
  detailCard: {
    backgroundColor: "#181f3b",
    border: "2px solid #4c5c96",
    borderRadius: "14px",
    padding: "14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "12px",
  },
  heroRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  heroSprite: {
    width: "76px",
    height: "76px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    backgroundColor: "#101529",
    borderRadius: "12px",
    border: "1px solid #3c497a",
    padding: "6px",
  },
  heroMeta: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "4px",
  },
  heroName: {
    margin: 0,
    fontSize: "18px",
    color: "#fff",
  },
  levelDiff: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "15px",
    fontWeight: "bold",
  },
  arrow: {
    color: "#94a3b8",
    fontSize: "12px",
  },
  nextLevelText: {
    color: "#7cf6a3",
  },
  awakeningText: {
    fontSize: "11px",
    color: "#9ef0ff",
  },
  statGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
  },
  statBox: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 10px",
    borderRadius: "8px",
    backgroundColor: "#101529",
    border: "1px solid #2b345e",
    fontSize: "12px",
  },
  statLabel: {
    color: "#cbd5e1",
  },
  statUp: {
    color: "#7cf6a3",
  },
  costRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "8px 10px",
    borderRadius: "8px",
    backgroundColor: "#101529",
    fontSize: "12px",
  },
  enhanceBtn: {
    width: "100%",
    padding: "13px",
    borderRadius: "10px",
    border: "2px solid #fff",
    background: "linear-gradient(180deg, #ffe066 0%, #f59e0b 100%)",
    color: "#111",
    fontSize: "15px",
    fontWeight: "bold",
  },
  rosterSection: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  },
  rosterTitle: {
    margin: 0,
    fontSize: "13px",
    color: "#ffe066",
  },
  rosterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "8px",
  },
  rosterCard: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "3px",
    padding: "10px 6px",
    borderRadius: "10px",
    border: "2px solid #3c497a",
    color: "#fff",
    cursor: "pointer",
  },
  rosterSprite: {
    width: "44px",
    height: "44px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
  },
  rosterName: {
    fontSize: "11px",
    fontWeight: "bold",
  },
  rosterLv: {
    fontSize: "10px",
    color: "#9ef0ff",
  },
};