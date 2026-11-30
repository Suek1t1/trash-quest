"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { resultWait } from "@/app/clean/wait";
import type { CharacterId } from "@/lib/data/characters";
import { SKILLS, SKILL_IDS } from "@/lib/game";
import {
  enhanceCharacter,
  EXP_PER_MATERIAL,
  getCharacterStats,
  savePlayer,
  type EnhanceResult,
} from "@/lib/player";
import { usePlayer } from "@/lib/use-player";

type AnimStage = "leveling" | "stats" | "skill" | "done";

export default function EnhancePage() {
  const player = usePlayer();

  const [selectedId, setSelectedId] = useState<CharacterId>("hero");
  const [useCount, setUseCount] = useState<number>(1);
  const [enhanceResult, setEnhanceResult] = useState<EnhanceResult | null>(null);
  const [toastMessage, setToastMessage] = useState("");

  // レベルアップ演出用のステート（level-up-result.tsx から移植）
  const [animStage, setAnimStage] = useState<AnimStage>("leveling");
  const [displayLevel, setDisplayLevel] = useState(1);
  const [displayExp, setDisplayExp] = useState(0);
  const [displayExpToNext, setDisplayExpToNext] = useState(75);
  const [gaugeWidth, setGaugeWidth] = useState(0);
  const [gaugeTransition, setGaugeTransition] = useState("none");
  const [levelBanner, setLevelBanner] = useState<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(""), 2200);
  };

  // 選択中キャラが所持リストにない場合は hero に戻す
  const currentSelectedId = player.ownedCharacterIds.includes(selectedId)
    ? selectedId
    : "hero";
  const selectedStats = getCharacterStats(player, currentSelectedId);
  const maxUsable = Math.max(1, player.enhanceMaterials);
  const effectiveCount = Math.min(useCount, player.enhanceMaterials);

  // レベルアップ演出アニメーション実行
  useEffect(() => {
    if (!enhanceResult) return;
    let cancelled = false;

    const { before, after, levelsGained, unlockedSkills } = enhanceResult;
    setAnimStage("leveling");
    setDisplayLevel(before.level);
    setDisplayExp(before.exp);
    setDisplayExpToNext(before.expToNext);
    setGaugeTransition("none");
    setGaugeWidth((before.exp / before.expToNext) * 100);
    setLevelBanner(null);

    const animateExp = async () => {
      const fast = levelsGained > 3;
      const fillDuration = fast ? 190 : 750;
      const resetDuration = fast ? 55 : 160;
      let level = before.level;
      let expToNext = before.expToNext;

      await resultWait(180);
      for (let index = 0; index < levelsGained; index += 1) {
        if (cancelled) return;
        setGaugeTransition(`width ${fillDuration}ms linear`);
        setDisplayExp(expToNext);
        setGaugeWidth(100);
        await resultWait(fillDuration);
        if (cancelled) return;

        level += 1;
        expToNext += 12;
        setDisplayLevel(level);
        setDisplayExp(0);
        setDisplayExpToNext(expToNext);
        setGaugeTransition("none");
        setGaugeWidth(0);
        setLevelBanner(index + 1);
        await resultWait(resetDuration);
      }

      if (cancelled) return;
      const finalFillDuration = fast ? 300 : 600;
      setLevelBanner(null);
      setGaugeTransition(`width ${finalFillDuration}ms ease-out`);
      await resultWait(20);
      setDisplayExp(after.exp);
      setDisplayExpToNext(after.expToNext);
      setGaugeWidth((after.exp / after.expToNext) * 100);
      await resultWait(finalFillDuration + 180);
      if (cancelled) return;

      setAnimStage("stats");
      await resultWait(700);
      if (cancelled) return;
      if (unlockedSkills.length > 0) {
        setAnimStage("skill");
        await resultWait(850);
        if (cancelled) return;
      }
      setAnimStage("done");
    };

    void animateExp();
    return () => {
      cancelled = true;
    };
  }, [enhanceResult]);

  const handleEnhance = () => {
    if (player.enhanceMaterials <= 0) {
      showToast("⚠️ 強化素材がありません！掃除クエストで集めよう");
      return;
    }
    const countToUse = Math.max(1, Math.min(useCount, player.enhanceMaterials));
    const result = enhanceCharacter(player, currentSelectedId, countToUse);
    if (!result) return;

    savePlayer(result.player);
    setEnhanceResult(result);
    setUseCount(1);
  };

  // レベルアップ演出画面（選択したキャラクターで再生）
  if (enhanceResult) {
    const { before, after, earnedExp, unlockedSkills } = enhanceResult;
    const stageOrder: AnimStage[] = ["leveling", "stats", "skill", "done"];
    const atLeast = (target: AnimStage) =>
      stageOrder.indexOf(animStage) >= stageOrder.indexOf(target);

    const statRows = [
      ["HP", before.maxHp, after.maxHp - before.maxHp],
      ["MP", before.maxMp, after.maxMp - before.maxMp],
      ["攻撃力", before.attack, after.attack - before.attack],
      ["防御力", before.defense, after.defense - before.defense],
    ] as const;

    return (
      <main
        style={{
          ...styles.resultPage,
          cursor: animStage === "done" ? "pointer" : "default",
        }}
        onClick={() => animStage === "done" && setEnhanceResult(null)}
        role={animStage === "done" ? "button" : undefined}
        tabIndex={animStage === "done" ? 0 : -1}
      >
        <div style={styles.expTitle}>ENHANCE RESULT</div>
        <img
          src={after.image}
          alt={after.name}
          style={styles.resultHero}
        />
        <div style={styles.resultCharName}>{after.name}</div>
        <div style={styles.levelLabel}>LV {displayLevel}</div>
        <div style={styles.earnedExp}>獲得EXP +{earnedExp}</div>

        <div style={styles.expTrack}>
          <div
            style={{
              ...styles.expFill,
              width: `${gaugeWidth}%`,
              transition: gaugeTransition,
            }}
          />
        </div>
        <div style={styles.expValue}>
          {displayExp} / {displayExpToNext}
        </div>

        {levelBanner !== null && (
          <div key={levelBanner} style={styles.levelUpBanner}>
            LEVEL UP!
          </div>
        )}

        {atLeast("stats") && (
          <section style={styles.statPanel}>
            {statRows.map(([label, prevVal, increase]) => (
              <div key={label} style={styles.statRow}>
                <span>{label}</span>
                <span>
                  {prevVal}{" "}
                  <strong style={styles.increase}>+{increase}</strong>
                </span>
              </div>
            ))}
          </section>
        )}

        {atLeast("skill") &&
          SKILL_IDS.filter((id) => unlockedSkills.includes(id)).map((id) => (
            <section key={id} style={styles.skillCard}>
              <div style={styles.newMagic}>NEW MAGIC!</div>
              <div style={styles.fireIcon}>{SKILLS[id].icon}</div>
              <strong style={styles.skillName}>{SKILLS[id].name}</strong>
              <span style={styles.skillDescription}>
                {SKILLS[id].description}
              </span>
            </section>
          ))}

        <div style={styles.tapHint}>
          {animStage === "done" ? "画面をタップして強化画面へ戻る" : "強化中…"}
        </div>
      </main>
    );
  }

  const currentExpPercent = Math.min(
    100,
    (selectedStats.exp / selectedStats.expToNext) * 100,
  );

  return (
    <div style={styles.container}>
      {/* 上部ヘッダー */}
      <header style={styles.header}>
        <Link href="/home" style={styles.homeButton}>
          🏠 ホーム
        </Link>
        <div style={styles.headerTitle}>キャラクター強化</div>
        <div style={styles.materialBadge}>
          <span>💎</span>
          <strong>{player.enhanceMaterials}</strong>
        </div>
      </header>

      {toastMessage && <div style={styles.toast}>{toastMessage}</div>}

      {/* 選択中キャラクターのステータス詳細 */}
      <section style={styles.selectedPanel}>
        <div style={styles.selectedTop}>
          <img
            src={selectedStats.image}
            alt={selectedStats.name}
            style={styles.selectedSprite}
          />
          <div style={styles.selectedMainInfo}>
            <div style={styles.selectedRole}>{selectedStats.role}</div>
            <div style={styles.selectedNameRow}>
              <strong style={styles.selectedName}>{selectedStats.name}</strong>
              <span style={styles.selectedLevel}>LV {selectedStats.level}</span>
            </div>
            {/* 現在の経験値ゲージ */}
            <div style={styles.miniExpTrack}>
              <div
                style={{ ...styles.miniExpFill, width: `${currentExpPercent}%` }}
              />
            </div>
            <div style={styles.miniExpText}>
              EXP {selectedStats.exp} / {selectedStats.expToNext}
            </div>
          </div>
        </div>

        <div style={styles.selectedStatsGrid}>
          <div style={styles.statChip}>
            <span>HP</span>
            <strong>{selectedStats.maxHp}</strong>
          </div>
          <div style={styles.statChip}>
            <span>MP</span>
            <strong>{selectedStats.maxMp}</strong>
          </div>
          <div style={styles.statChip}>
            <span>攻撃</span>
            <strong>{selectedStats.attack}</strong>
          </div>
          <div style={styles.statChip}>
            <span>防御</span>
            <strong>{selectedStats.defense}</strong>
          </div>
        </div>
      </section>

      {/* 強化対象キャラクター選択リスト */}
      <section style={styles.rosterSection}>
        <div style={styles.sectionLabel}>強化するキャラクターを選択</div>
        <div style={styles.rosterGrid}>
          {player.ownedCharacterIds.map((id) => {
            const stats = getCharacterStats(player, id);
            const isSelected = id === currentSelectedId;
            return (
              <button
                key={id}
                type="button"
                style={{
                  ...styles.charCard,
                  borderColor: isSelected ? "#5ce1e6" : "#4c588a",
                  backgroundColor: isSelected ? "#213555" : "#1a1f38",
                }}
                onClick={() => {
                  setSelectedId(id);
                  setUseCount(1);
                }}
              >
                <span style={styles.cardLevelBadge}>LV {stats.level}</span>
                <img
                  src={stats.image}
                  alt={stats.name}
                  style={styles.cardSprite}
                />
                <div style={styles.cardName}>{stats.name}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 下部コントロール：素材数選択＆強化実行ボタン */}
      <footer style={styles.footer}>
        <div style={styles.materialControlRow}>
          <span style={styles.materialLabel}>
            💎 使用数：<strong>{effectiveCount}</strong> 個（+{effectiveCount * EXP_PER_MATERIAL} EXP）
          </span>
          <div style={styles.countButtons}>
            <button
              type="button"
              style={styles.countBtn}
              disabled={player.enhanceMaterials <= 0}
              onClick={() => setUseCount((c) => Math.max(1, c - 1))}
            >
              -
            </button>
            <button
              type="button"
              style={styles.countBtn}
              disabled={player.enhanceMaterials <= 0}
              onClick={() => setUseCount((c) => Math.min(maxUsable, c + 1))}
            >
              +
            </button>
            <button
              type="button"
              style={styles.maxBtn}
              disabled={player.enhanceMaterials <= 0}
              onClick={() => setUseCount(maxUsable)}
            >
              MAX
            </button>
          </div>
        </div>

        <button
          type="button"
          style={{
            ...styles.enhanceButton,
            opacity: player.enhanceMaterials > 0 ? 1 : 0.45,
          }}
          onClick={handleEnhance}
        >
          💎 強化を実行する
        </button>
      </footer>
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
    backgroundColor: "#111322",
    color: "#fff",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 16px",
    backgroundColor: "#1a1f38",
    borderBottom: "2px solid #5ce1e6",
  },
  homeButton: {
    backgroundColor: "#2c3252",
    color: "#fff",
    textDecoration: "none",
    fontSize: "13px",
    fontWeight: "bold",
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #fff",
  },
  headerTitle: {
    fontSize: "17px",
    fontWeight: "bold",
    color: "#5ce1e6",
  },
  materialBadge: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    backgroundColor: "rgba(0, 210, 255, 0.15)",
    border: "1px solid #5ce1e6",
    borderRadius: "20px",
    padding: "4px 10px",
    fontSize: "14px",
    color: "#9ef0ff",
  },
  toast: {
    position: "absolute" as const,
    top: "64px",
    left: "50%",
    transform: "translateX(-50%)",
    backgroundColor: "rgba(0,0,0,0.92)",
    color: "#ffe066",
    border: "1px solid #e6b800",
    padding: "6px 14px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: "bold",
    zIndex: 50,
    whiteSpace: "nowrap" as const,
  },
  selectedPanel: {
    margin: "12px 14px 8px",
    padding: "12px",
    backgroundColor: "#1a1f38",
    border: "2px solid #4c588a",
    borderRadius: "12px",
  },
  selectedTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "10px",
  },
  selectedSprite: {
    width: "64px",
    height: "64px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    backgroundColor: "#111322",
    borderRadius: "10px",
    border: "1px solid #5ce1e6",
    padding: "4px",
  },
  selectedMainInfo: {
    flex: 1,
  },
  selectedRole: {
    fontSize: "11px",
    color: "#5ce1e6",
    fontWeight: "bold",
  },
  selectedNameRow: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: "6px",
  },
  selectedName: {
    fontSize: "18px",
  },
  selectedLevel: {
    fontSize: "16px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  miniExpTrack: {
    width: "100%",
    height: "10px",
    backgroundColor: "#0b0d17",
    borderRadius: "6px",
    overflow: "hidden",
    border: "1px solid #555",
  },
  miniExpFill: {
    height: "100%",
    background: "linear-gradient(90deg, #58d68d, #d4ff72)",
  },
  miniExpText: {
    fontSize: "11px",
    color: "#ccc",
    marginTop: "3px",
    textAlign: "right" as const,
  },
  selectedStatsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "6px",
  },
  statChip: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    backgroundColor: "#111322",
    padding: "6px 4px",
    borderRadius: "8px",
    fontSize: "12px",
  },
  rosterSection: {
    flex: 1,
    padding: "6px 14px",
    overflowY: "auto" as const,
  },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: "bold",
    color: "#ccc",
    marginBottom: "8px",
  },
  rosterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "8px",
  },
  charCard: {
    position: "relative" as const,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    padding: "8px 4px",
    border: "2px solid #4c588a",
    borderRadius: "8px",
    color: "#fff",
    cursor: "pointer",
  },
  cardLevelBadge: {
    alignSelf: "flex-start",
    fontSize: "9px",
    fontWeight: "bold",
    color: "#ffe066",
    backgroundColor: "rgba(0,0,0,0.65)",
    padding: "1px 4px",
    borderRadius: "4px",
    marginBottom: "2px",
  },
  cardSprite: {
    width: "44px",
    height: "44px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
  },
  cardName: {
    fontSize: "10px",
    fontWeight: "bold",
    marginTop: "4px",
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
    width: "100%",
    textAlign: "center" as const,
  },
  footer: {
    padding: "12px 16px 20px",
    backgroundColor: "#1a1f38",
    borderTop: "2px solid #4c588a",
    display: "flex",
    flexDirection: "column" as const,
    gap: "10px",
  },
  materialControlRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  materialLabel: {
    fontSize: "13px",
    color: "#9ef0ff",
  },
  countButtons: {
    display: "flex",
    gap: "6px",
  },
  countBtn: {
    width: "32px",
    height: "28px",
    borderRadius: "6px",
    border: "1px solid #fff",
    backgroundColor: "#2c3252",
    color: "#fff",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  maxBtn: {
    height: "28px",
    padding: "0 8px",
    borderRadius: "6px",
    border: "1px solid #5ce1e6",
    backgroundColor: "#1b4965",
    color: "#9ef0ff",
    fontSize: "11px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  enhanceButton: {
    width: "100%",
    padding: "14px",
    borderRadius: "10px",
    border: "2px solid #fff",
    background: "linear-gradient(135deg, #0072ff 0%, #00c6ff 100%)",
    color: "#fff",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    boxShadow: "0 4px 14px rgba(0, 198, 255, 0.4)",
  },
  // レベルアップ演出画面用スタイル
  resultPage: {
    position: "relative" as const,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    width: "100%",
    maxWidth: "420px",
    minHeight: "100vh",
    margin: "0 auto",
    padding: "20px 18px 24px",
    boxSizing: "border-box" as const,
    overflow: "hidden",
    color: "#fff",
    background:
      "radial-gradient(circle at 50% 0%, rgba(255,215,0,0.16), transparent 38%), #0b0b16",
    boxShadow: "0 0 40px rgba(0,0,0,0.8)",
  },
  expTitle: {
    color: "#ffe28a",
    fontSize: "24px",
    fontWeight: 900,
    letterSpacing: "0.15em",
    textShadow: "0 0 14px rgba(255,215,0,0.55)",
  },
  resultHero: {
    height: "140px",
    marginTop: "10px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    filter: "drop-shadow(0 8px 8px rgba(0,0,0,0.55))",
  },
  resultCharName: {
    marginTop: "4px",
    fontSize: "16px",
    color: "#9ef0ff",
    fontWeight: "bold",
  },
  levelLabel: { marginTop: "2px", fontSize: "24px", fontWeight: "bold" },
  earnedExp: {
    margin: "8px 0",
    color: "#7cf6a3",
    fontSize: "18px",
    fontWeight: "bold",
  },
  expTrack: {
    width: "100%",
    height: "18px",
    overflow: "hidden",
    border: "2px solid #fff",
    borderRadius: "10px",
    backgroundColor: "#242438",
    boxShadow: "0 0 10px rgba(255,255,255,0.18)",
  },
  expFill: {
    height: "100%",
    borderRadius: "8px",
    background: "linear-gradient(90deg, #58d68d, #d4ff72)",
    boxShadow: "0 0 12px rgba(124,246,163,0.8)",
  },
  expValue: { marginTop: "5px", color: "#d9d9e7", fontSize: "12px" },
  levelUpBanner: {
    position: "absolute" as const,
    top: "34%",
    zIndex: 10,
    padding: "15px 26px",
    color: "#fff9c4",
    background:
      "linear-gradient(90deg, transparent, rgba(255,174,0,0.9), transparent)",
    fontSize: "34px",
    fontWeight: 900,
    letterSpacing: "0.08em",
    textShadow: "0 0 18px #fff, 0 0 28px #ffb300",
    animation: "level-up-pop 0.8s ease-out",
  },
  statPanel: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
    marginTop: "16px",
  },
  statRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "10px",
    borderRadius: "8px",
    backgroundColor: "rgba(255,255,255,0.08)",
    fontWeight: "bold",
  },
  increase: { color: "#7cf6a3", marginLeft: "5px" },
  skillCard: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    width: "78%",
    marginTop: "16px",
    padding: "12px 16px",
    border: "2px solid #ffbe55",
    borderRadius: "13px",
    background:
      "linear-gradient(145deg, rgba(102,30,25,0.95), rgba(35,18,35,0.98))",
    boxShadow: "0 0 20px rgba(255,116,66,0.35)",
  },
  newMagic: {
    color: "#ffe28a",
    fontSize: "11px",
    fontWeight: "bold",
    letterSpacing: "0.2em",
  },
  fireIcon: { fontSize: "34px", lineHeight: 1.2 },
  skillName: { fontSize: "21px" },
  skillDescription: { marginTop: "3px", color: "#f1c9bd", fontSize: "12px" },
  tapHint: {
    minHeight: "20px",
    marginTop: "auto",
    paddingTop: "16px",
    color: "#d2d2df",
    fontSize: "13px",
    animation: "tap-pulse 1.6s ease-in-out infinite",
  },
};
