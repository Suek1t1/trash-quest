"use client";

import Link from "next/link";
import { useState } from "react";

import { buyItem, savePlayer } from "@/lib/player";
import { useGameData, type ItemMaster } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";

// 画面は横向き前提。アイテムカードは 2列×3行 を一度に表示し、4個目以降の行は縦スクロール
const HEADER_HEIGHT = 56;
const BOTTOM_PADDING = 12;
const GRID_GAP = 10;
const VISIBLE_ROWS = 3;

export default function ShopPage() {
  const player = usePlayer();
  const { data: gameData, loading } = useGameData();
  const [notice, setNotice] = useState("旅商人がアイテムを販売している。");

  // 購入確認ダイアログの対象アイテム（null のときは非表示）
  const [pendingItem, setPendingItem] = useState<ItemMaster | null>(null);

  const items = gameData?.itemList ?? [];

  const purchase = (item: ItemMaster) => {
    const nextPlayer = buyItem(player, item.item_id, item.price);
    setPendingItem(null);
    if (!nextPlayer) return;

    savePlayer(nextPlayer);
    setNotice(`${item.name}を購入した！`);
  };

  return (
    <main style={styles.container}>
      <img src="/img/background-home.png" alt="" style={styles.background} />

      {/* ② 所持コイン（右上） */}
      <div style={styles.goldContainer} aria-label={`所持ゴールド ${player.gold}`}>
        <img src="/img/gold.png" alt="" style={styles.goldIcon} />
        <span>{player.gold}</span>
      </div>

      <p style={styles.notice} aria-live="polite">{notice}</p>

      {/* ④ アイテムカード（2列×3行、はみ出す分はスクロール） */}
      <section style={styles.itemGrid}>
        {loading ? (
          <p style={styles.loadingText}>商品を読み込み中...</p>
        ) : (
          items.map((item) => {
            const canBuy = player.gold >= item.price;

            return (
              <article key={item.item_id} style={styles.itemCard}>
                <img src={item.image_url} alt="" style={styles.itemImage} />
                <div style={styles.itemDetails}>
                  <div style={styles.itemNameRow}>
                    <strong style={styles.itemName}>{item.name}</strong>
                    <span style={styles.owned}>
                      所持 ×{player.inventory[item.item_id] ?? 0}
                    </span>
                  </div>
                  <p style={styles.description}>{item.description}</p>
                  {/* ⑤ 購入ボタン（価格表示） */}
                  <button
                    type="button"
                    style={{
                      ...styles.buyButton,
                      opacity: canBuy ? 1 : 0.46,
                    }}
                    disabled={!canBuy}
                    onClick={() => setPendingItem(item)}
                    aria-label={`${item.name}を${item.price}ゴールドで購入`}
                  >
                    {canBuy ? `購入　${item.price}G` : `${item.price}G（不足）`}
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* 購入確認ダイアログ */}
      {pendingItem && (
        <div style={styles.overlay} onClick={() => setPendingItem(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${pendingItem.name}の購入確認`}
            style={styles.dialog}
            onClick={(event) => event.stopPropagation()}
          >
            <img src={pendingItem.image_url} alt="" style={styles.dialogImage} />
            <div style={styles.dialogBody}>
              <strong style={styles.dialogName}>{pendingItem.name}</strong>
              <p style={styles.dialogDescription}>{pendingItem.description}</p>
              <div style={styles.goldChange}>
                <img src="/img/gold.png" alt="" style={styles.goldIcon} />
                <span>{player.gold}</span>
                <span aria-hidden="true">→</span>
                <span>{player.gold - pendingItem.price}</span>
                <span style={styles.priceNote}>（-{pendingItem.price}G）</span>
              </div>
              <div style={styles.dialogButtons}>
                <button type="button" style={styles.cancelButton} onClick={() => setPendingItem(null)}>
                  やめる
                </button>
                <button type="button" style={styles.confirmButton} onClick={() => purchase(pendingItem)}>
                  購入する
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ① ホーム（左下） */}
      <Link href="/home" style={styles.homeButton}>ホーム</Link>
    </main>
  );
}

const styles = {
  container: {
    position: "relative" as const,
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
    color: "#fff",
    backgroundColor: "#101827",
    fontFamily: "sans-serif",
  },
  background: {
    position: "absolute" as const,
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover" as const,
    filter: "brightness(0.28) blur(2px)",
    transform: "scale(1.03)",
  },
  goldContainer: {
    position: "absolute" as const,
    top: "10px",
    right: "16px",
    zIndex: 3,
    display: "flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 14px",
    border: "1px solid #d4af37",
    borderRadius: "8px",
    backgroundColor: "rgba(0,0,0,0.68)",
    fontSize: "16px",
    fontWeight: "bold",
  },
  goldIcon: {
    width: "22px",
    height: "22px",
    objectFit: "contain" as const,
  },
  notice: {
    position: "absolute" as const,
    top: "16px",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 2,
    margin: 0,
    color: "#fff1aa",
    fontSize: "13px",
    fontWeight: "bold",
    textShadow: "0 1px 3px #000",
    whiteSpace: "nowrap" as const,
  },
  itemGrid: {
    position: "absolute" as const,
    zIndex: 1,
    top: `${HEADER_HEIGHT}px`,
    bottom: `${BOTTOM_PADDING}px`,
    left: "14%",
    right: "14%",
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    // 3行がちょうど画面に収まる高さ。4行目以降はスクロール
    gridAutoRows: `calc((100vh - ${HEADER_HEIGHT + BOTTOM_PADDING}px - ${GRID_GAP * (VISIBLE_ROWS - 1)}px) / ${VISIBLE_ROWS})`,
    gap: `${GRID_GAP}px 24px`,
    overflowY: "auto" as const,
    scrollSnapType: "y proximity" as const,
  },
  loadingText: {
    gridColumn: "1 / -1",
    textAlign: "center" as const,
    color: "#d2d8e2",
    fontSize: "13px",
    padding: "24px 0",
  },
  itemCard: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    alignItems: "center",
    gap: "10px",
    minHeight: 0,
    padding: "8px 10px",
    border: "1px solid rgba(255,255,255,0.22)",
    borderRadius: "10px",
    background: "linear-gradient(135deg, rgba(35,49,72,0.94), rgba(19,27,43,0.96))",
    boxShadow: "0 5px 14px rgba(0,0,0,0.34)",
    scrollSnapAlign: "start" as const,
  },
  itemImage: {
    width: "clamp(40px, 12vh, 72px)",
    height: "clamp(40px, 12vh, 72px)",
    objectFit: "contain" as const,
    filter: "drop-shadow(0 4px 7px rgba(0,0,0,0.55))",
  },
  itemDetails: { minWidth: 0 },
  itemNameRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    color: "#fff3bd",
  },
  itemName: { fontSize: "14px" },
  owned: { color: "#cbd5e1", fontSize: "11px", whiteSpace: "nowrap" as const },
  description: { margin: "2px 0 6px", color: "#d2d8e2", fontSize: "11px" },
  buyButton: {
    width: "100%",
    minHeight: "30px",
    border: "1px solid #ffe07a",
    borderRadius: "8px",
    color: "#2b1c0a",
    background: "linear-gradient(#ffe37e, #d99b29)",
    cursor: "pointer",
    fontWeight: "bold",
    fontSize: "13px",
  },
  overlay: {
    position: "absolute" as const,
    inset: 0,
    zIndex: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.62)",
  },
  dialog: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    alignItems: "center",
    gap: "18px",
    width: "min(560px, 86vw)",
    padding: "18px 22px",
    border: "1px solid #ffe07a",
    borderRadius: "12px",
    background: "linear-gradient(135deg, rgba(35,49,72,0.98), rgba(19,27,43,0.98))",
    boxShadow: "0 10px 30px rgba(0,0,0,0.6)",
  },
  dialogImage: {
    width: "clamp(70px, 24vh, 120px)",
    height: "clamp(70px, 24vh, 120px)",
    objectFit: "contain" as const,
    filter: "drop-shadow(0 4px 7px rgba(0,0,0,0.55))",
  },
  dialogBody: { display: "grid", gap: "8px", minWidth: 0 },
  dialogName: { color: "#fff3bd", fontSize: "18px" },
  dialogDescription: { margin: 0, color: "#d2d8e2", fontSize: "13px" },
  goldChange: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "17px",
    fontWeight: "bold",
  },
  priceNote: { color: "#ffb4b4", fontSize: "12px" },
  dialogButtons: { display: "flex", gap: "10px", marginTop: "4px" },
  cancelButton: {
    flex: 1,
    minHeight: "36px",
    border: "1px solid rgba(255,255,255,0.4)",
    borderRadius: "8px",
    color: "#fff",
    backgroundColor: "rgba(255,255,255,0.1)",
    cursor: "pointer",
    fontWeight: "bold",
  },
  confirmButton: {
    flex: 1,
    minHeight: "36px",
    border: "1px solid #ffe07a",
    borderRadius: "8px",
    color: "#2b1c0a",
    background: "linear-gradient(#ffe37e, #d99b29)",
    cursor: "pointer",
    fontWeight: "bold",
  },
  homeButton: {
    position: "absolute" as const,
    left: "14px",
    bottom: "14px",
    zIndex: 3,
    padding: "10px 20px",
    border: "1px solid rgba(255,255,255,0.5)",
    borderRadius: "8px",
    color: "#fff",
    backgroundColor: "rgba(0,0,0,0.68)",
    textDecoration: "none",
    fontSize: "14px",
    fontWeight: "bold",
  },
};