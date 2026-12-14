"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import homeSpotsJson from "@/public/home-spots.json";
import { evaluateAchievements } from "@/lib/achievements";
import {
  addPlayerExp,
  savePlayer,
} from "@/lib/player";
import { useGameData } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";

type HomeSpot = {
  id: string;
  x: number;
  y: number;
};

type PlacedCharacter = {
  spotId: string;
  characterId: string;
  x: number;
  y: number;
  hasBubble: boolean;
};

const SPOTS = homeSpotsJson as HomeSpot[];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function HomePage() {
  const player = usePlayer();
  const { data: gameData } = useGameData();
  const stageRef = useRef<HTMLDivElement>(null);

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const [placedChars, setPlacedChars] = useState<PlacedCharacter[]>([]);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const activeBanners = gameData?.banners ?? [];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(""), 2400);
  };

  // 所持キャラをスポットJSONからランダム配置
  // 2. 配置用 useEffect を以下に差し替え
  const ownedKey = player.ownedCharacterIds.join(",");

  useEffect(() => {
    const owned = player.ownedCharacterIds;
    if (owned.length === 0) return;

    setPlacedChars((prev) => {
      // すでに配置済みのキャラがいれば位置と吹き出し状態をそのまま維持
      const existingMap = new Map(prev.map((c) => [c.characterId, c]));
      const usedSpotIds = new Set(prev.map((c) => c.spotId));
      const freeSpots = shuffleArray(
        SPOTS.filter((s) => !usedSpotIds.has(s.id)),
      );

      let freeIdx = 0;
      const next: PlacedCharacter[] = [];

      for (let i = 0; i < owned.length; i += 1) {
        const characterId = owned[i];
        const existing = existingMap.get(characterId);
        if (existing) {
          next.push(existing);
        } else if (freeIdx < freeSpots.length) {
          const spot = freeSpots[freeIdx];
          freeIdx += 1;
          next.push({
            spotId: spot.id,
            characterId,
            x: spot.x,
            y: spot.y,
            hasBubble: prev.length === 0 && i === 0,
          });
        }
      }

      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownedKey]);

  // 一定間隔でランダムなキャラに「！」吹き出しを出現
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPlacedChars((prev) => {
        if (prev.length === 0) return prev;
        const activeCount = prev.filter((c) => c.hasBubble).length;
        if (activeCount >= 2) return prev;
        const candidates = prev
          .map((c, index) => ({ c, index }))
          .filter(({ c }) => !c.hasBubble);
        if (candidates.length === 0) return prev;
        const picked =
          candidates[Math.floor(Math.random() * candidates.length)].index;
        return prev.map((item, idx) =>
          idx === picked ? { ...item, hasBubble: true } : item,
        );
      });
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  // イベントバナー自動切り替え
  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  const claimableCount = useMemo(
    () =>
      evaluateAchievements(player, gameData?.achievements ?? []).filter(
        (a) => a.isCompleted && !a.isClaimed,
      ).length,
    [player, gameData?.achievements],
  );

  const clampPan = (nextX: number, nextY: number) => {
    const stage = stageRef.current;
    if (!stage) return { x: nextX, y: nextY };
    const rect = stage.getBoundingClientRect();
    const mapW = rect.width * 1.25;
    const mapH = rect.height * 1.25;
    const maxOffsetX = Math.max(40, (mapW - rect.width) / 2);
    const maxOffsetY = Math.max(40, (mapH - rect.height) / 2);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan(clampPan(dragRef.current.originX + dx, dragRef.current.originY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleBubbleClaim = (spotId: string, charName: string) => {
    setPlacedChars((prev) =>
      prev.map((item) =>
        item.spotId === spotId ? { ...item, hasBubble: false } : item,
      ),
    );

    const roll = Math.random();
    const itemPool = gameData?.itemList ?? [];

    if (roll < 0.4 || itemPool.length === 0) {
      const bonusGold = 120;
      savePlayer(
        addPlayerExp({ ...player, gold: player.gold + bonusGold }, 15),
      );
      showToast(`💬 ${charName}から「${bonusGold} G」をもらった！`);
    } else if (roll < 0.75) {
      const bonusMat = 2;
      savePlayer(
        addPlayerExp(
          { ...player, enhanceMaterials: player.enhanceMaterials + bonusMat },
          15,
        ),
      );
      showToast(`💬 ${charName}から「強化素材 ×${bonusMat}」をもらった！`);
    } else {
      const pickedItem =
        itemPool[Math.floor(Math.random() * itemPool.length)];
      const nextInv = {
        ...player.inventory,
        [pickedItem.item_id]: (player.inventory[pickedItem.item_id] ?? 0) + 1,
      };
      savePlayer(addPlayerExp({ ...player, inventory: nextInv }, 15));
      showToast(`💬 ${charName}から「${pickedItem.name}」をもらった！`);
    }
  };

  const activeBanner =
    activeBanners.length > 0
      ? activeBanners[bannerIndex % activeBanners.length]
      : null;

  return (
    <div
      ref={stageRef}
      style={styles.stage}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* ドラッグ移動できる箱庭マップレイヤー */}
      <div
        style={{
          ...styles.worldLayer,
          transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`,
        }}
      >
        <img
          src="/img/background-home.png"
          alt="箱庭マップ"
          draggable={false}
          style={styles.worldMapImage}
        />

        {placedChars.map((item) => {
          const charMaster = gameData?.characters[item.characterId];
          const charName = charMaster?.name ?? item.characterId;
          const charImage =
            charMaster?.image_url ?? `/img/${item.characterId}.png`;

          return (
            <div
              key={`${item.spotId}-${item.characterId}`}
              style={{
                ...styles.placedCharAnchor,
                left: `${item.x}%`,
                top: `${item.y}%`,
              }}
            >
              {item.hasBubble && (
                <button
                  type="button"
                  style={styles.exclaimBubble}
                  onClick={() => handleBubbleClaim(item.spotId, charName)}
                  aria-label="吹き出しを受け取る"
                >
                  ！
                </button>
              )}
              <img
                src={charImage}
                alt=""
                draggable={false}
                style={styles.placedCharSprite}
              />
            </div>
          );
        })}
      </div>

      {toastMessage && <div style={styles.toast}>{toastMessage}</div>}

      {/* 左上：コンパクトなプロフィールバッジ */}
      <div style={styles.topLeftHud}>
        <Link
          href="/profile"
          style={styles.miniProfileBadge}
          aria-label="プロフィール画面へ"
        >
          <span style={styles.miniPersonIcon}>👤</span>
          <span style={styles.miniLevelText}>Lv.{player.playerLevel}</span>
        </Link>
      </div>

      {/* 右上：通貨バー＋イベントバナー */}
      <div style={styles.topRightHud}>
        <div style={styles.currencyBar}>
          <div style={styles.currencySlot}>
            <img src="/img/gold.png" alt="コイン" style={styles.currencyIcon} />
            <span style={styles.currencyValueLeft}>{player.gold}</span>
          </div>
          <div style={styles.currencySlot}>
            <span style={styles.gemIcon}>💎</span>
            <span style={styles.currencyValueLeft}>
              {player.enhanceMaterials}
            </span>
          </div>
          <button
            type="button"
            style={styles.gearBtn}
            onClick={() => setSettingsOpen(true)}
            aria-label="設定"
          >
            ⚙
          </button>
        </div>

        {activeBanner && (
          <div style={styles.bannerSection}>
            <Link href={activeBanner.href} style={styles.bannerFrame}>
              <img
                src={activeBanner.image_url}
                alt={activeBanner.title}
                style={styles.bannerImage}
              />
            </Link>
            <div style={styles.bannerDots}>
              {activeBanners.map((slide, idx) => (
            <button
              key={slide.banner_id}
              type="button"
              aria-label={`バナー${idx + 1}`}
              onClick={() => setBannerIndex(idx)}
              style={{
                ...styles.dotButton,
                backgroundColor:
                  idx === bannerIndex ? "#ffe066" : "rgba(255,255,255,0.45)",
              }}
            />
          ))}
        </div>
      </div>
    )}
      </div>

      {/* 左側：ミッション・お知らせ */}
      <div style={styles.leftSideGroup}>
        <Link href="/achievements" style={styles.overlayIconBtn}>
          <span style={styles.bigOverlayIcon}>🎯</span>
          <span style={styles.overlayBottomLabel}>ミッション</span>
          {claimableCount > 0 && (
            <span style={styles.badgeDot}>{claimableCount}</span>
          )}
        </Link>
        <button
          type="button"
          style={styles.overlayIconBtn}
          onClick={() => setNoticeOpen(true)}
        >
          <span style={styles.bigOverlayIcon}>📢</span>
          <span style={styles.overlayBottomLabel}>お知らせ</span>
        </button>
      </div>

      {/* 左下：ガチャ・ショップ・パーティ・強化 */}
      <nav style={styles.bottomLeftDock} aria-label="サブメニュー">
        <Link href="/gacha" style={styles.dockTile}>
          <span style={styles.bigDockIcon}>🎰</span>
          <span style={styles.dockBottomLabel}>ガチャ</span>
        </Link>
        <Link href="/shop" style={styles.dockTile}>
          <span style={styles.bigDockIcon}>🛒</span>
          <span style={styles.dockBottomLabel}>ショップ</span>
        </Link>
        <Link href="/party-edit" style={styles.dockTile}>
          <span style={styles.bigDockIcon}>👥</span>
          <span style={styles.dockBottomLabel}>パーティ</span>
        </Link>
        <Link href="/enhance" style={styles.dockTile}>
          <span style={styles.bigDockIcon}>💎</span>
          <span style={styles.dockBottomLabel}>強化</span>
        </Link>
      </nav>

      {/* 右下：片付け・冒険 */}
      <div style={styles.bottomRightDock}>
        <Link href="/clean" style={styles.cleanBtn}>
          <span style={styles.bigActionIcon}>🧹</span>
          <span style={styles.actionBottomLabel}>片付け</span>
        </Link>
        <Link href="/rpg" style={styles.adventureBtn}>
          <span style={styles.bigActionIcon}>⚔</span>
          <span style={styles.actionBottomLabel}>冒険</span>
        </Link>
      </div>

      {/* お知らせモーダル */}
      {noticeOpen && (
        <div style={styles.modalBackdrop} onClick={() => setNoticeOpen(false)}>
          <section
            style={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <header style={styles.modalHeader}>
              <strong>お知らせ</strong>
              <button
                type="button"
                style={styles.modalClose}
                onClick={() => setNoticeOpen(false)}
              >
                ×
              </button>
            </header>
            <p style={styles.modalText}>
              ・背景マップはドラッグで移動できます。
              <br />
              ・キャラ上の「！」をタップすると報酬を獲得できます。
              <br />
              ・左上の人マークからプロフィール画面を開けます。
            </p>
          </section>
        </div>
      )}

      {/* 設定モーダル */}
      {settingsOpen && (
        <div style={styles.modalBackdrop} onClick={() => setSettingsOpen(false)}>
          <section
            style={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <header style={styles.modalHeader}>
              <strong>設定</strong>
              <button
                type="button"
                style={styles.modalClose}
                onClick={() => setSettingsOpen(false)}
              >
                ×
              </button>
            </header>
            <button
              type="button"
              style={styles.resetBtn}
              onClick={() => {
                setPan({ x: 0, y: 0 });
                setSettingsOpen(false);
              }}
            >
              マップ位置を中央に戻す
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

const styles = {
  stage: {
    position: "relative" as const,
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
    background: "linear-gradient(180deg, #6ec3ff 0%, #a9deff 100%)",
    userSelect: "none" as const,
    touchAction: "none" as const,
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
  },
  worldLayer: {
    position: "absolute" as const,
    top: "50%",
    left: "50%",
    width: "120vw",
    height: "120vh",
    minWidth: "960px",
    minHeight: "640px",
    transition: "transform 0.04s linear",
    zIndex: 1,
  },
  worldMapImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain" as const,
    display: "block",
  },
  placedCharAnchor: {
    position: "absolute" as const,
    transform: "translate(-50%, -50%)",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    zIndex: 3,
  },
  exclaimBubble: {
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    border: "2px solid #fff",
    backgroundColor: "#ff4757",
    color: "#fff",
    fontSize: "16px",
    fontWeight: 900,
    cursor: "pointer",
    marginBottom: "2px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.35)",
  },
  placedCharSprite: {
    width: "60px",
    height: "60px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    filter: "drop-shadow(0 5px 5px rgba(0,0,0,0.45))",
  },
  toast: {
    position: "fixed" as const,
    top: "64px",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 40,
    padding: "6px 14px",
    borderRadius: "999px",
    backgroundColor: "rgba(15, 20, 38, 0.92)",
    border: "1px solid #ffe066",
    color: "#ffe066",
    fontSize: "12px",
    fontWeight: "bold",
    whiteSpace: "nowrap" as const,
  },
  topLeftHud: {
    position: "fixed" as const,
    top: "10px",
    left: "10px",
    zIndex: 20,
  },
  miniProfileBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    padding: "4px 9px 4px 6px",
    borderRadius: "999px",
    backgroundColor: "rgba(18, 23, 44, 0.85)",
    border: "1.5px solid #ffe066",
    color: "#fff",
    textDecoration: "none",
    boxShadow: "0 4px 10px rgba(0,0,0,0.35)",
  },
  miniPersonIcon: {
    fontSize: "14px",
    lineHeight: 1,
  },
  miniLevelText: {
    fontSize: "11px",
    fontWeight: 800,
    color: "#ffe066",
    lineHeight: 1,
  },
  topRightHud: {
    position: "fixed" as const,
    top: "10px",
    right: "10px",
    zIndex: 20,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "flex-end",
    gap: "8px",
  },
  currencyBar: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    minWidth: "240px",
    padding: "5px 10px",
    borderRadius: "999px",
    backgroundColor: "rgba(18, 23, 44, 0.85)",
    border: "1.5px solid rgba(255, 224, 102, 0.75)",
    color: "#fff",
  },
  currencySlot: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: "5px",
    minWidth: "82px",
  },
  currencyIcon: {
    width: "16px",
    height: "16px",
    objectFit: "contain" as const,
    flexShrink: 0,
  },
  gemIcon: {
    fontSize: "14px",
    lineHeight: 1,
    flexShrink: 0,
  },
  currencyValueLeft: {
    fontSize: "12px",
    fontWeight: 700,
    textAlign: "left" as const,
  },
  gearBtn: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    border: "1px solid rgba(255,255,255,0.45)",
    backgroundColor: "rgba(255,255,255,0.12)",
    color: "#fff",
    fontSize: "12px",
    cursor: "pointer",
    flexShrink: 0,
  },
  bannerSection: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "4px",
  },
  bannerFrame: {
    width: "220px",
    aspectRatio: "3 / 1",
    borderRadius: "8px",
    overflow: "hidden",
    textDecoration: "none",
    display: "block",
    boxShadow: "0 6px 14px rgba(0,0,0,0.35)",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
    objectFit: "cover" as const,
    display: "block",
  },
  bannerPlaceholder: {
    width: "100%",
    height: "100%",
    boxSizing: "border-box" as const,
    padding: "6px 10px",
    borderRadius: "8px",
    border: "1.5px solid #ffe066",
    backgroundColor: "rgba(18, 23, 44, 0.88)",
    color: "#fff",
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "center",
  },
  bannerBadge: {
    alignSelf: "flex-start",
    padding: "1px 5px",
    borderRadius: "3px",
    color: "#111",
    fontSize: "9px",
    fontWeight: 900,
    marginBottom: "2px",
  },
  bannerTitle: {
    fontSize: "11px",
    fontWeight: "bold",
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  bannerSubtitle: {
    fontSize: "9px",
    color: "#cfd6f0",
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  bannerDots: {
    display: "flex",
    gap: "6px",
  },
  dotButton: {
    width: "7px",
    height: "7px",
    transform: "rotate(45deg)",
    padding: 0,
    border: "1px solid #ffe066",
    cursor: "pointer",
  },
  leftSideGroup: {
    position: "fixed" as const,
    left: "10px",
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: 20,
    display: "flex",
    flexDirection: "column" as const,
    gap: "10px",
  },
  overlayIconBtn: {
    position: "relative" as const,
    width: "54px",
    height: "54px",
    borderRadius: "14px",
    border: "1.5px solid #ffe066",
    backgroundColor: "rgba(18, 23, 44, 0.82)",
    color: "#fff",
    textDecoration: "none",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    padding: 0,
    boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
  },
  bigOverlayIcon: {
    fontSize: "26px",
    lineHeight: 1,
    transform: "translateY(-3px)",
  },
  overlayBottomLabel: {
    position: "absolute" as const,
    bottom: "3px",
    left: 0,
    right: 0,
    textAlign: "center" as const,
    fontSize: "9px",
    fontWeight: 800,
    color: "#fff",
    backgroundColor: "rgba(0, 0, 0, 0.58)",
    padding: "1px 0",
    lineHeight: 1.1,
  },
  badgeDot: {
    position: "absolute" as const,
    top: "-5px",
    right: "-5px",
    minWidth: "16px",
    height: "16px",
    borderRadius: "999px",
    backgroundColor: "#ff4757",
    color: "#fff",
    fontSize: "9px",
    fontWeight: "bold",
    display: "grid",
    placeItems: "center",
    padding: "0 3px",
  },
  bottomLeftDock: {
    position: "fixed" as const,
    left: "10px",
    bottom: "10px",
    zIndex: 20,
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "5px 8px",
    borderRadius: "16px",
    backgroundColor: "rgba(18, 23, 44, 0.82)",
    border: "1.5px solid rgba(255, 224, 102, 0.7)",
    boxShadow: "0 6px 16px rgba(0,0,0,0.35)",
  },
  dockTile: {
    position: "relative" as const,
    width: "52px",
    height: "52px",
    borderRadius: "12px",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    color: "#fff",
    textDecoration: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  bigDockIcon: {
    fontSize: "28px",
    lineHeight: 1,
    transform: "translateY(-4px)",
  },
  dockBottomLabel: {
    position: "absolute" as const,
    bottom: "2px",
    left: 0,
    right: 0,
    textAlign: "center" as const,
    fontSize: "9px",
    fontWeight: 800,
    color: "#fff",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    padding: "1px 0",
    lineHeight: 1.1,
  },
  bottomRightDock: {
    position: "fixed" as const,
    right: "10px",
    bottom: "10px",
    zIndex: 20,
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  cleanBtn: {
    position: "relative" as const,
    width: "66px",
    height: "56px",
    borderRadius: "14px",
    border: "1.5px solid #ffe066",
    background: "linear-gradient(135deg, rgba(217,130,24,0.9), rgba(156,61,36,0.92))",
    color: "#fff",
    textDecoration: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    boxShadow: "0 6px 16px rgba(0,0,0,0.35)",
  },
  adventureBtn: {
    position: "relative" as const,
    width: "66px",
    height: "56px",
    borderRadius: "14px",
    border: "1.5px solid #9ef0ff",
    background: "linear-gradient(135deg, rgba(28,126,214,0.9), rgba(54,79,199,0.92))",
    color: "#fff",
    textDecoration: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    boxShadow: "0 6px 16px rgba(0,0,0,0.35)",
  },
  bigActionIcon: {
    fontSize: "28px",
    lineHeight: 1,
    transform: "translateY(-4px)",
  },
  actionBottomLabel: {
    position: "absolute" as const,
    bottom: "2px",
    left: 0,
    right: 0,
    textAlign: "center" as const,
    fontSize: "10px",
    fontWeight: 800,
    color: "#fff",
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    padding: "1px 0",
    lineHeight: 1.1,
  },
  modalBackdrop: {
    position: "fixed" as const,
    inset: 0,
    zIndex: 50,
    backgroundColor: "rgba(0,0,0,0.65)",
    display: "grid",
    placeItems: "center",
    padding: "16px",
  },
  modalCard: {
    width: "100%",
    maxWidth: "340px",
    padding: "16px",
    borderRadius: "12px",
    border: "2px solid #ffe066",
    backgroundColor: "#161b33",
    color: "#fff",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "10px",
    color: "#ffe066",
  },
  modalClose: {
    width: "26px",
    height: "26px",
    borderRadius: "50%",
    border: "1px solid #aaa",
    backgroundColor: "transparent",
    color: "#fff",
    cursor: "pointer",
  },
  modalText: {
    fontSize: "12px",
    lineHeight: 1.7,
    color: "#dce2f7",
    margin: "0 0 10px",
  },
  resetBtn: {
    width: "100%",
    padding: "8px",
    borderRadius: "8px",
    border: "1px solid #ffe066",
    backgroundColor: "#26305c",
    color: "#ffe066",
    fontWeight: "bold",
    cursor: "pointer",
  },
};