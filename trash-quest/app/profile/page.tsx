"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  getCharacterStats,
  savePlayer,
  updatePlayerName,
  type PlayerState,
} from "@/lib/player";
import { useGameData } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";

// 画面は横向き前提。左にキャラクター（GIF）、右にプロフィール情報を並べる。
// プロフィールに表示するキャラは players.favorite_player_character_id
// （player_characters の行ID）に保存する。

function resolveProfileCharacterId(player: PlayerState): string | null {
  const favoriteRowId = player.favoritePlayerCharacterId;
  if (favoriteRowId) {
    const found = player.ownedCharacterIds.find(
      (id) => player.characterRowIds[id] === favoriteRowId,
    );
    if (found) return found;
  }
  return player.partyIds[0] ?? player.ownedCharacterIds[0] ?? null;
}

export default function ProfilePage() {
  const player = usePlayer();
  const { data: gameData } = useGameData();

  // null の間は保存済みの名前を表示し、入力を始めた時点から下書きを持つ
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const nameInput = nameDraft ?? player.playerName;
  const [savedNotice, setSavedNotice] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  // ✎ボタンを押した間だけ名前変更フォームを表示する
  const [editingName, setEditingName] = useState(false);

  const rankPct = Math.min(
    100,
    Math.round((player.playerExp / Math.max(1, player.playerExpToNext)) * 100),
  );

  const profileCharacterId = resolveProfileCharacterId(player);
  const profileCharacter = profileCharacterId
    ? getCharacterStats(player, profileCharacterId, gameData)
    : null;

  const ownedCharacters = useMemo(
    () =>
      player.ownedCharacterIds.map((id) =>
        getCharacterStats(player, id, gameData),
      ),
    [player, gameData],
  );

  const showNotice = (message: string) => {
    setSavedNotice(message);
    window.setTimeout(() => setSavedNotice(""), 2000);
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = updatePlayerName(player, nameInput);
    savePlayer(updated);
    setNameDraft(null);
    setEditingName(false);
    showNotice("プレイヤー名を保存しました");
  };

  const handleSelectCharacter = (characterId: string) => {
    const rowId = player.characterRowIds[characterId] ?? crypto.randomUUID();
    savePlayer({
      ...player,
      favoritePlayerCharacterId: rowId,
      characterRowIds: { ...player.characterRowIds, [characterId]: rowId },
    });
    setPickerOpen(false);
    showNotice("プロフィールのキャラクターを変更しました");
  };

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <Link href="/home" style={styles.backButton}>
          ◀ ホーム
        </Link>
        <h1 style={styles.title}>プレイヤープロフィール</h1>
        <div style={styles.headerSpacer} />
      </header>

      {savedNotice && (
        <div style={styles.toast} role="status">
          {savedNotice}
        </div>
      )}

      <div style={styles.body}>
        {/* 左：キャラクター画像 */}
        <section style={styles.characterPanel}>
          {profileCharacter ? (
            <img
              src={profileCharacter.image}
              alt={profileCharacter.name}
              style={styles.characterImage}
            />
          ) : (
            <div style={styles.noCharacter}>キャラクター未所持</div>
          )}
          {profileCharacter && (
            <div style={styles.characterName}>{profileCharacter.name}</div>
          )}
          <button
            type="button"
            style={styles.changeCharButton}
            disabled={ownedCharacters.length === 0}
            onClick={() => setPickerOpen(true)}
          >
            キャラ変更
          </button>
        </section>

        {/* 右：プロフィール情報（はみ出す分は縦スクロール） */}
        <section style={styles.infoPanel}>
          <div style={styles.nameRow}>
            <div style={styles.nameBox}>{player.playerName}</div>
            <button
              type="button"
              style={styles.pencilButton}
              aria-label="名前を編集する"
              aria-expanded={editingName}
              onClick={() => {
                // 閉じるときは未保存の入力を破棄する
                setNameDraft(null);
                setEditingName((open) => !open);
              }}
            >
              ✎
            </button>
            <div style={styles.rankPill}>RANK LV.{player.playerLevel}</div>
          </div>

          <div
            style={styles.expTrack}
            role="progressbar"
            aria-valuenow={rankPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ ...styles.expFill, width: `${rankPct}%` }} />
          </div>
          <div style={styles.expCaption}>
            Rank EXP {player.playerExp} / {player.playerExpToNext}
          </div>

          {editingName && (
            <form onSubmit={handleSaveName} style={styles.nameForm}>
              <input
                autoFocus
                type="text"
                value={nameInput}
                maxLength={12}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="プレイヤー名（最大12文字）"
                aria-label="プレイヤー名"
                style={styles.input}
              />
              <button type="submit" style={styles.saveButton}>
                名前変更
              </button>
            </form>
          )}

          <h2 style={styles.sectionTitle}>プレイ記録</h2>
          <div style={styles.statsGrid}>
            <StatBox label="累計お掃除" value={`${player.stats.totalCleanups} 回`} />
            <StatBox
              label="累計ゴミ回収"
              value={`${player.stats.totalTrashCollected} 個`}
            />
            <StatBox
              label="累計ガチャ"
              value={`${player.stats.totalGachaPulls} 回`}
            />
            <StatBox label="最高到達階層" value={`第${player.highestFloor}階層`} />
          </div>
        </section>
      </div>

      {pickerOpen && (
        <div
          style={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-label="キャラクター選択"
          onClick={() => setPickerOpen(false)}
        >
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <strong>キャラクターを選択</strong>
              <button
                type="button"
                style={styles.closeButton}
                aria-label="閉じる"
                onClick={() => setPickerOpen(false)}
              >
                ✕
              </button>
            </div>
            <div style={styles.charGrid}>
              {ownedCharacters.map((c) => {
                const selected = c.id === profileCharacterId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={selected}
                    style={{
                      ...styles.charCard,
                      borderColor: selected ? "#ffe066" : "#3c497a",
                      backgroundColor: selected ? "#2b2f4d" : "#11162b",
                    }}
                    onClick={() => handleSelectCharacter(c.id)}
                  >
                    <img src={c.image} alt="" style={styles.charThumb} />
                    <span style={styles.charLabel}>{c.name}</span>
                    <small style={styles.charLevel}>Lv.{c.level}</small>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.statBox}>
      <span style={styles.statLabel}>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const styles = {
  container: {
    position: "relative" as const,
    display: "flex",
    flexDirection: "column" as const,
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
    backgroundColor: "#111528",
    color: "#fff",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    height: "52px",
    flexShrink: 0,
    padding: "0 14px",
    backgroundColor: "#19203d",
    borderBottom: "2px solid #ffe066",
  },
  backButton: {
    color: "#fff",
    textDecoration: "none",
    fontSize: "13px",
    fontWeight: "bold",
    backgroundColor: "#2b345e",
    padding: "7px 12px",
    borderRadius: "6px",
    border: "1px solid #8fa1d9",
  },
  title: {
    margin: 0,
    fontSize: "17px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  headerSpacer: { width: "78px" },
  toast: {
    position: "absolute" as const,
    top: "60px",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 20,
    padding: "6px 14px",
    borderRadius: "999px",
    backgroundColor: "#1f3b2d",
    border: "1px solid #7cf6a3",
    color: "#7cf6a3",
    fontSize: "12px",
    fontWeight: "bold",
  },
  body: {
    display: "flex",
    flex: 1,
    minHeight: 0,
    gap: "12px",
    padding: "12px",
  },
  characterPanel: {
    position: "relative" as const,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    flex: "0 0 34%",
    minHeight: 0,
    gap: "6px",
    padding: "10px",
    borderRadius: "12px",
    backgroundColor: "#181f3b",
    border: "1px solid #3c497a",
  },
  characterImage: {
    flex: 1,
    minHeight: 0,
    maxWidth: "100%",
    objectFit: "contain" as const,
  },
  noCharacter: {
    flex: 1,
    display: "grid",
    placeItems: "center",
    color: "#aab2d1",
    fontSize: "13px",
  },
  characterName: {
    fontSize: "13px",
    fontWeight: "bold",
    color: "#ffe066",
  },
  changeCharButton: {
    padding: "7px 18px",
    borderRadius: "8px",
    border: "2px solid #8fa1d9",
    backgroundColor: "#2b345e",
    color: "#fff",
    fontSize: "13px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  infoPanel: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto" as const,
    padding: "12px 14px",
    borderRadius: "12px",
    backgroundColor: "#181f3b",
    border: "1px solid #3c497a",
  },
  nameRow: {
    display: "flex",
    alignItems: "stretch",
    gap: "8px",
    marginBottom: "8px",
  },
  nameBox: {
    flex: 1,
    minWidth: 0,
    padding: "8px 12px",
    borderRadius: "8px",
    backgroundColor: "#11162b",
    border: "1px solid #59689e",
    fontSize: "16px",
    fontWeight: "bold",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap" as const,
  },
  pencilButton: {
    width: "38px",
    borderRadius: "8px",
    border: "1px solid #59689e",
    backgroundColor: "#2b345e",
    color: "#fff",
    fontSize: "16px",
    cursor: "pointer",
  },
  rankPill: {
    display: "grid",
    placeItems: "center",
    padding: "0 12px",
    borderRadius: "8px",
    backgroundColor: "#5f3dc4",
    color: "#e5dbff",
    fontSize: "12px",
    fontWeight: "bold",
    whiteSpace: "nowrap" as const,
  },
  expTrack: {
    height: "8px",
    borderRadius: "999px",
    backgroundColor: "#0c1020",
    overflow: "hidden",
  },
  expFill: {
    height: "100%",
    backgroundColor: "#7cf6a3",
  },
  expCaption: {
    margin: "3px 0 10px",
    fontSize: "10px",
    color: "#b8c0e0",
  },
  nameForm: {
    display: "flex",
    gap: "8px",
    marginBottom: "12px",
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid #59689e",
    backgroundColor: "#0e1326",
    color: "#fff",
    fontSize: "13px",
  },
  saveButton: {
    padding: "8px 14px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#ffe066",
    color: "#111",
    fontSize: "13px",
    fontWeight: "bold",
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
  },
  sectionTitle: {
    margin: "0 0 8px",
    fontSize: "13px",
    color: "#ffe066",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
  },
  statBox: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "2px",
    padding: "8px 10px",
    borderRadius: "8px",
    backgroundColor: "#11162b",
    border: "1px solid #3c497a",
    fontSize: "14px",
    textAlign: "center" as const,
  },
  statLabel: {
    fontSize: "11px",
    color: "#b8c0e0",
  },
  overlay: {
    position: "absolute" as const,
    inset: 0,
    zIndex: 30,
    display: "grid",
    placeItems: "center",
    padding: "12px",
    backgroundColor: "rgba(5, 8, 20, 0.78)",
  },
  modal: {
    display: "flex",
    flexDirection: "column" as const,
    width: "min(760px, 100%)",
    maxHeight: "100%",
    borderRadius: "12px",
    backgroundColor: "#181f3b",
    border: "2px solid #ffe066",
    overflow: "hidden",
  },
  modalHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 14px",
    backgroundColor: "#19203d",
    borderBottom: "1px solid #3c497a",
    fontSize: "14px",
  },
  closeButton: {
    border: "none",
    background: "transparent",
    color: "#fff",
    fontSize: "16px",
    cursor: "pointer",
  },
  charGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
    gap: "10px",
    padding: "12px",
    overflowY: "auto" as const,
  },
  charCard: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "2px",
    padding: "8px 6px",
    borderRadius: "10px",
    border: "2px solid #3c497a",
    color: "#fff",
    cursor: "pointer",
  },
  charThumb: {
    width: "100%",
    height: "84px",
    objectFit: "contain" as const,
  },
  charLabel: {
    fontSize: "12px",
    fontWeight: "bold",
  },
  charLevel: {
    fontSize: "10px",
    color: "#aab2d1",
  },
};
