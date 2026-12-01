"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { CHARACTERS, type CharacterId } from "@/lib/data/characters";
import {
  GACHAS,
  getGachaRates,
  type GachaDefinition,
} from "@/lib/data/gachas";
import { SKILLS } from "@/lib/data/skills";
import {
  drawGacha,
  savePlayer,
  type GachaPullItem,
} from "@/lib/player";
import { usePlayer } from "@/lib/use-player";

type SummonStage = "idle" | "shaking" | "opening";

export default function GachaPage() {
  const player = usePlayer();

  const [ratesModalGacha, setRatesModalGacha] =
    useState<GachaDefinition | null>(null);
  const [detailCharId, setDetailCharId] = useState<CharacterId | null>(null);

  // 召喚演出と結果表示用のステート
  const [summonStage, setSummonStage] = useState<SummonStage>("idle");
  const [pendingResults, setPendingResults] = useState<GachaPullItem[] | null>(
    null,
  );
  const [pullResults, setPullResults] = useState<GachaPullItem[] | null>(null);
  const [toastMessage, setToastMessage] = useState("");
  const timersRef = useRef<number[]>([]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(""), 2200);
  };

  const clearSummonTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  // 演出をスキップして即結果を表示する
  const finishSummonAnimation = (results: GachaPullItem[]) => {
    clearSummonTimers();
    setSummonStage("idle");
    setPendingResults(null);
    setPullResults(results);
  };

  const handlePull = (gacha: GachaDefinition, count: 1 | 10) => {
    if (summonStage !== "idle") return;

    const cost = count === 1 ? gacha.singleCost : gacha.multiCost;
    if (player.gold < cost) {
      showToast(`⚠️ ゴールドが足りません（必要: ${cost}G）`);
      return;
    }

    const outcome = drawGacha(player, gacha.id, count);
    if (!outcome) return;

    // データは先に確定して保存
    savePlayer(outcome.player);
    setPendingResults(outcome.results);

    // 演出スタート：1. 宝箱が揺れる
    setSummonStage("shaking");

    // 2. 1.1秒後に宝箱がパカッと開く
    const openTimer = window.setTimeout(() => {
      setSummonStage("opening");
    }, 1100);

    // 3. 1.8秒後に結果モーダルを表示
    const resultTimer = window.setTimeout(() => {
      finishSummonAnimation(outcome.results);
    }, 1800);

    timersRef.current = [openTimer, resultTimer];
  };

  const detailChar = detailCharId ? CHARACTERS[detailCharId] : null;
  const hasNewCharacter = pendingResults?.some((r) => r.isNew) ?? false;

  return (
    <div style={styles.container}>
      {/* アニメーション定義 */}
      <style>{`
        @keyframes chestShake {
          0%, 100% { transform: translate(0, 0) rotate(0deg) scale(1); }
          15% { transform: translate(-6px, -2px) rotate(-5deg) scale(1.03); }
          30% { transform: translate(6px, 0) rotate(5deg) scale(1.05); }
          45% { transform: translate(-7px, -3px) rotate(-6deg) scale(1.06); }
          60% { transform: translate(7px, 0) rotate(6deg) scale(1.08); }
          75% { transform: translate(-5px, -2px) rotate(-4deg) scale(1.09); }
          90% { transform: translate(5px, 0) rotate(4deg) scale(1.1); }
        }
        @keyframes chestPop {
          0% { transform: scale(0.85); filter: brightness(2.5); }
          50% { transform: scale(1.2); filter: brightness(1.4); }
          100% { transform: scale(1.05); filter: brightness(1); }
        }
        @keyframes ringSpin {
          0% { transform: rotate(0deg) scale(0.95); }
          50% { transform: rotate(180deg) scale(1.05); }
          100% { transform: rotate(360deg) scale(0.95); }
        }
        @keyframes flashFade {
          0% { opacity: 0.95; }
          100% { opacity: 0; }
        }
        @keyframes cardPopIn {
          0% { opacity: 0; transform: scale(0.5) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        .summon-chest-shake {
          animation: chestShake 0.45s infinite ease-in-out;
        }
        .summon-chest-open {
          animation: chestPop 0.45s ease-out forwards;
        }
        .summon-magic-ring {
          animation: ringSpin 2.4s linear infinite;
        }
        .summon-flash {
          animation: flashFade 0.55s ease-out forwards;
        }
        .result-card-anim {
          animation: cardPopIn 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.2) backwards;
        }
      `}</style>

      {/* 上部固定ヘッダー */}
      <header style={styles.header}>
        <Link href="/home" style={styles.homeButton}>
          🏠 ホーム
        </Link>
        <div style={styles.headerTitle}>注目ガチャ</div>
        <div style={styles.goldContainer}>
          <img src="/img/gold.png" alt="ゴールド" style={styles.goldIcon} />
          <span style={styles.goldText}>{player.gold}</span>
        </div>
      </header>

      {toastMessage && <div style={styles.toast}>{toastMessage}</div>}

      {/* 中央スクロールエリア：ガチャ筐体リスト */}
      <div style={styles.gachaList}>
        {GACHAS.map((gacha) => {
          const canSingle = player.gold >= gacha.singleCost;
          const canMulti = player.gold >= gacha.multiCost;

          return (
            <section key={gacha.id} style={styles.gachaCard}>
              {/* 1段目：開催期限 ＆ 提供割合ボタン */}
              <div style={styles.cardTopBar}>
                <span style={styles.endDate}>{gacha.endDate}</span>
                <button
                  type="button"
                  style={styles.ratesButton}
                  onClick={() => setRatesModalGacha(gacha)}
                >
                  提供割合
                </button>
              </div>

              {/* 2段目：ガチャバナー画像（16:9比率） */}
              <div style={styles.bannerWrapper}>
                <img
                  src={gacha.bannerImage}
                  alt={gacha.title}
                  style={styles.bannerImage}
                />
              </div>

              {/* 3段目：注目キャラアイコン一覧 */}
              <div style={styles.featuredSection}>
                <div style={styles.featuredLabel}>注目キャラ</div>
                <div style={styles.featuredRow}>
                  {gacha.featuredCharacterIds.map((charId) => {
                    const char = CHARACTERS[charId];
                    return (
                      <button
                        key={charId}
                        type="button"
                        style={styles.featuredIconBtn}
                        onClick={() => setDetailCharId(charId)}
                        aria-label={`${char.name}の詳細を見る`}
                      >
                        <img
                          src={char.image}
                          alt={char.name}
                          style={styles.featuredSprite}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4段目：シングル / 10連ボタン */}
              <div style={styles.pullButtonsRow}>
                <button
                  type="button"
                  style={{
                    ...styles.singleButton,
                    opacity: canSingle ? 1 : 0.45,
                  }}
                  onClick={() => handlePull(gacha, 1)}
                >
                  <span style={styles.pullBtnMain}>シングルガチャ</span>
                  <span style={styles.pullBtnCost}>
                    <img src="/img/gold.png" alt="" style={styles.miniCoin} />
                    {gacha.singleCost}
                  </span>
                </button>

                <button
                  type="button"
                  style={{
                    ...styles.multiButton,
                    opacity: canMulti ? 1 : 0.45,
                  }}
                  onClick={() => handlePull(gacha, 10)}
                >
                  <span style={styles.pullBtnMain}>10連ガチャ</span>
                  <span style={styles.pullBtnCost}>
                    <img src="/img/gold.png" alt="" style={styles.miniCoin} />
                    {gacha.multiCost}
                  </span>
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* 召喚演出オーバーレイ */}
      {summonStage !== "idle" && pendingResults && (
        <div
          style={styles.summonOverlay}
          onClick={() => finishSummonAnimation(pendingResults)}
        >
          {/* 開いた瞬間の白フラッシュ */}
          {summonStage === "opening" && (
            <div className="summon-flash" style={styles.flashLayer} />
          )}

          {/* 背後の光のオーラ＆魔法陣 */}
          <div
            className="summon-magic-ring"
            style={{
              ...styles.magicRing,
              borderColor: hasNewCharacter ? "#ff66cc" : "#ffe066",
              boxShadow: hasNewCharacter
                ? "0 0 40px #ff33aa, inset 0 0 25px #00ffff"
                : "0 0 35px #ffcc00, inset 0 0 20px #ff9900",
            }}
          />

          {/* 宝箱スプライト */}
          <img
            src={
              summonStage === "shaking"
                ? "/img/tresure-closed.png"
                : "/img/tresure-opened.png"
            }
            alt="召喚宝箱"
            className={
              summonStage === "shaking"
                ? "summon-chest-shake"
                : "summon-chest-open"
            }
            style={styles.summonChest}
          />

          <div style={styles.summonText}>
            {summonStage === "shaking"
              ? hasNewCharacter
                ? "✨ 強い魔力を感じる…！"
                : "召喚中…"
              : "🎉 仲間が現れた！"}
          </div>
          <div style={styles.skipHint}>タップでスキップ</div>
        </div>
      )}

      {/* 提供割合モーダル */}
      {ratesModalGacha && (
        <div
          style={styles.modalOverlay}
          onClick={() => setRatesModalGacha(null)}
        >
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <strong>{ratesModalGacha.title} 提供割合</strong>
              <button
                type="button"
                style={styles.closeBtn}
                onClick={() => setRatesModalGacha(null)}
              >
                ×
              </button>
            </div>
            <div style={styles.ratesList}>
              {getGachaRates(ratesModalGacha).map((row) => {
                const char = CHARACTERS[row.characterId];
                return (
                  <div key={row.characterId} style={styles.rateRow}>
                    <div style={styles.rateCharInfo}>
                      <img
                        src={char.image}
                        alt={char.name}
                        style={styles.rateSprite}
                      />
                      <span>{char.name}</span>
                      {row.isPickup && (
                        <span style={styles.pickupTag}>UP</span>
                      )}
                    </div>
                    <strong>{row.ratePercent.toFixed(1)}%</strong>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 注目キャラ詳細モーダル */}
      {detailChar && (
        <div style={styles.modalOverlay} onClick={() => setDetailCharId(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <strong>
                {detailChar.name}（{detailChar.role}）
              </strong>
              <button
                type="button"
                style={styles.closeBtn}
                onClick={() => setDetailCharId(null)}
              >
                ×
              </button>
            </div>
            <div style={styles.detailTop}>
              <img
                src={detailChar.image}
                alt={detailChar.name}
                style={styles.detailSprite}
              />
              <div style={styles.statsGrid}>
                <span>
                  HP <strong>{detailChar.maxHp}</strong>
                </span>
                <span>
                  MP <strong>{detailChar.maxMp}</strong>
                </span>
                <span>
                  攻撃 <strong>{detailChar.attack}</strong>
                </span>
                <span>
                  防御 <strong>{detailChar.defense}</strong>
                </span>
              </div>
            </div>
            <div style={styles.skillsBox}>
              <div style={styles.skillsTitle}>✨ 保有魔法</div>
              {detailChar.skills.map((skillId) => {
                const skill = SKILLS[skillId];
                return (
                  <div key={skillId} style={styles.skillRow}>
                    <div>
                      {skill.icon} {skill.name}（MP {skill.mpCost}）
                    </div>
                    <small style={styles.skillDesc}>{skill.description}</small>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ガチャ結果モーダル */}
      {pullResults && (
        <div style={styles.modalOverlay} onClick={() => setPullResults(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <strong>🎉 召喚結果</strong>
              <button
                type="button"
                style={styles.closeBtn}
                onClick={() => setPullResults(null)}
              >
                ×
              </button>
            </div>
            <div
              style={{
                ...styles.resultsGrid,
                gridTemplateColumns:
                  pullResults.length === 1 ? "1fr" : "repeat(5, 1fr)",
              }}
            >
              {pullResults.map((item, idx) => {
                const char = CHARACTERS[item.characterId];
                const isSingle = pullResults.length === 1;
                return (
                  <div
                    key={idx}
                    className="result-card-anim"
                    style={{
                      ...styles.resultCard,
                      animationDelay: `${idx * 0.05}s`,
                      padding: isSingle ? "14px 8px" : "6px 2px",
                    }}
                  >
                    {item.isNew && <span style={styles.newBadge}>NEW!</span>}
                    <img
                      src={char.image}
                      alt={char.name}
                      style={{
                        ...styles.resultSprite,
                        width: isSingle ? "68px" : "36px",
                        height: isSingle ? "68px" : "36px",
                      }}
                    />
                    <div
                      style={{
                        ...styles.resultName,
                        fontSize: isSingle ? "14px" : "9px",
                      }}
                    >
                      {char.name}
                    </div>
                    <div
                      style={{
                        ...styles.resultCount,
                        fontSize: isSingle ? "12px" : "9px",
                      }}
                    >
                      所持 {item.newCount}
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              style={styles.okButton}
              onClick={() => setPullResults(null)}
            >
              OK
            </button>
          </div>
        </div>
      )}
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
    borderBottom: "2px solid #e6b800",
    zIndex: 10,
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
    fontSize: "18px",
    fontWeight: "bold",
    color: "#ffe066",
    letterSpacing: "1px",
  },
  goldContainer: {
    display: "flex",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    padding: "4px 10px",
    borderRadius: "20px",
    border: "1px solid #d4af37",
  },
  goldIcon: {
    width: "20px",
    height: "20px",
    objectFit: "contain" as const,
    marginRight: "4px",
  },
  goldText: {
    fontSize: "14px",
    fontWeight: "bold",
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
  gachaList: {
    flex: 1,
    overflowY: "auto" as const,
    padding: "12px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "16px",
  },
  gachaCard: {
    backgroundColor: "#1d223b",
    border: "2px solid #4c588a",
    borderRadius: "10px",
    padding: "10px",
    boxShadow: "0 6px 16px rgba(0,0,0,0.6)",
  },
  cardTopBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "8px",
  },
  endDate: {
    fontSize: "13px",
    fontWeight: "bold",
    color: "#fff",
  },
  ratesButton: {
    backgroundColor: "#235c75",
    color: "#9ef0ff",
    border: "1px solid #59c3e8",
    borderRadius: "6px",
    padding: "4px 10px",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  bannerWrapper: {
    position: "relative" as const,
    width: "100%",
    aspectRatio: "16 / 9",
    borderRadius: "8px",
    overflow: "hidden",
    border: "2px solid #ffe066",
    marginBottom: "8px",
    backgroundColor: "#0a0c18",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover" as const,
    display: "block",
  },
  featuredSection: {
    backgroundColor: "#121526",
    borderRadius: "8px",
    padding: "6px",
    marginBottom: "10px",
    border: "1px solid #343d63",
  },
  featuredLabel: {
    textAlign: "center" as const,
    fontSize: "10px",
    fontWeight: "bold",
    color: "#ccc",
    backgroundColor: "#252b47",
    borderRadius: "4px",
    padding: "1px 0",
    marginBottom: "6px",
  },
  featuredRow: {
    display: "flex",
    justifyContent: "center",
    gap: "8px",
  },
  featuredIconBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "64px",
    height: "64px",
    backgroundColor: "#1d223b",
    border: "2px solid #4c588a",
    borderRadius: "8px",
    padding: "2px",
    cursor: "pointer",
  },
  featuredSprite: {
    width: "56px",
    height: "56px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
  },
  pullButtonsRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
  },
  singleButton: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    padding: "8px 4px",
    borderRadius: "8px",
    border: "2px solid #ffd27d",
    background: "linear-gradient(180deg, #ff9900 0%, #cc5500 100%)",
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 4px 0 #7a3000",
  },
  multiButton: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    padding: "8px 4px",
    borderRadius: "8px",
    border: "2px solid #fff3a1",
    background: "linear-gradient(180deg, #ff4b2b 0%, #b31237 100%)",
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 4px 0 #66071d",
  },
  pullBtnMain: {
    fontSize: "14px",
    fontWeight: "900",
    textShadow: "0 1px 2px #000",
  },
  pullBtnCost: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "12px",
    fontWeight: "bold",
    marginTop: "2px",
  },
  miniCoin: {
    width: "14px",
    height: "14px",
    objectFit: "contain" as const,
  },
  summonOverlay: {
    position: "fixed" as const,
    inset: 0,
    backgroundColor: "rgba(8, 10, 22, 0.94)",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 120,
    cursor: "pointer",
  },
  flashLayer: {
    position: "fixed" as const,
    inset: 0,
    backgroundColor: "#fff",
    pointerEvents: "none" as const,
    zIndex: 130,
  },
  magicRing: {
    position: "absolute" as const,
    width: "210px",
    height: "210px",
    borderRadius: "50%",
    border: "4px dashed #ffe066",
    pointerEvents: "none" as const,
  },
  summonChest: {
    position: "relative" as const,
    width: "130px",
    height: "130px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    zIndex: 125,
  },
  summonText: {
    marginTop: "28px",
    fontSize: "18px",
    fontWeight: "900",
    color: "#ffe066",
    textShadow: "0 2px 8px rgba(0,0,0,0.9)",
    letterSpacing: "1px",
  },
  skipHint: {
    position: "absolute" as const,
    bottom: "36px",
    fontSize: "12px",
    color: "#aaa",
  },
  modalOverlay: {
    position: "fixed" as const,
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.78)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    padding: "16px",
  },
  modalContent: {
    width: "100%",
    maxWidth: "350px",
    backgroundColor: "#1a1f38",
    border: "3px solid #fff",
    borderRadius: "12px",
    padding: "16px",
    boxShadow: "0 10px 30px rgba(0,0,0,0.85)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
    color: "#ffe066",
    fontSize: "16px",
  },
  closeBtn: {
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    border: "1px solid #fff",
    backgroundColor: "rgba(255,255,255,0.1)",
    color: "#fff",
    fontSize: "16px",
    cursor: "pointer",
  },
  ratesList: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  },
  rateRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#111322",
    padding: "6px 10px",
    borderRadius: "6px",
    fontSize: "13px",
  },
  rateCharInfo: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  rateSprite: {
    width: "32px",
    height: "32px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
  },
  pickupTag: {
    backgroundColor: "#e94560",
    color: "#fff",
    fontSize: "10px",
    fontWeight: "bold",
    padding: "1px 5px",
    borderRadius: "4px",
  },
  detailTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "12px",
  },
  detailSprite: {
    width: "64px",
    height: "64px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    backgroundColor: "#111322",
    borderRadius: "8px",
    padding: "4px",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "6px 12px",
    fontSize: "13px",
  },
  skillsBox: {
    backgroundColor: "#111322",
    borderRadius: "8px",
    padding: "10px",
  },
  skillsTitle: {
    fontSize: "12px",
    fontWeight: "bold",
    color: "#7dff9b",
    marginBottom: "6px",
  },
  skillRow: {
    marginBottom: "6px",
    fontSize: "13px",
  },
  skillDesc: {
    display: "block",
    color: "#bbb",
    fontSize: "11px",
  },
  resultsGrid: {
    display: "grid",
    gap: "6px",
    marginBottom: "14px",
  },
  resultCard: {
    position: "relative" as const,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    backgroundColor: "#111322",
    border: "1px solid #ffe066",
    borderRadius: "6px",
    padding: "6px 2px",
  },
  newBadge: {
    position: "absolute" as const,
    top: "-6px",
    left: "-2px",
    backgroundColor: "#ff3b5c",
    color: "#fff",
    fontSize: "8px",
    fontWeight: "bold",
    padding: "1px 4px",
    borderRadius: "4px",
  },
  resultSprite: {
    width: "36px",
    height: "36px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
  },
  resultName: {
    fontSize: "9px",
    fontWeight: "bold",
    marginTop: "2px",
    textAlign: "center" as const,
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
    width: "100%",
  },
  resultCount: {
    fontSize: "9px",
    color: "#7dff9b",
  },
  okButton: {
    width: "100%",
    padding: "10px",
    backgroundColor: "#ffe066",
    color: "#111",
    border: "none",
    borderRadius: "8px",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
};
