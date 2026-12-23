"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getCharacterStats,
  savePlayer,
  updatePartyIds,
  type CharacterComputedStats,
} from "@/lib/player";
import { useGameData } from "@/lib/use-game-data";
import { usePlayer } from "@/lib/use-player";

export default function PartyEditPage() {
  const player = usePlayer();
  const { data: gameData } = useGameData();

  const [draftPartyIds, setDraftPartyIds] = useState<string[]>([]);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string>("");

  useEffect(() => {
    if (player.partyIds && player.partyIds.length > 0) {
      setDraftPartyIds(player.partyIds);
    }
  }, [player.partyIds]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2200);
  };

  const hasUnsavedChanges =
    JSON.stringify(draftPartyIds) !== JSON.stringify(player.partyIds);

  const toggleDraftMember = (id: string) => {
    const isAlreadyInParty = draftPartyIds.includes(id);

    if (isAlreadyInParty) {
      if (draftPartyIds.length <= 1) {
        showToast("⚠️ パーティには最低1人必要です");
        return;
      }
      setDraftPartyIds((prev) => prev.filter((mId) => mId !== id));
    } else {
      if (draftPartyIds.length >= 4) {
        showToast("⚠️ 最大4人までです！先に誰かを外してください");
        return;
      }
      setDraftPartyIds((prev) => [...prev, id]);
    }
  };

  const handleSave = () => {
    const updatedPlayer = updatePartyIds(player, draftPartyIds);
    savePlayer(updatedPlayer);
    showToast("✅ パーティ編成を保存しました！");
  };

  const partySlots: (CharacterComputedStats | null)[] = [0, 1, 2, 3].map(
    (idx) => {
      const id = draftPartyIds[idx];
      return id ? getCharacterStats(player, id, gameData) : null;
    },
  );

  const selectedChar = selectedCharId
    ? getCharacterStats(player, selectedCharId, gameData)
    : null;

  return (
    <div className="party-edit-page" style={styles.container}>
      {/* 上部ヘッダー */}
      <div className="party-edit-header" style={styles.header}>
        <Link href="/home" className="party-edit-home" style={styles.homeButton}>
          🏠 ホーム
        </Link>
        <div className="party-edit-title" style={styles.title}>パーティー編成</div>
        <div style={{ width: "70px" }} />
      </div>

      {toastMessage && (
        <div className="party-edit-toast" style={styles.toast}>
          {toastMessage}
        </div>
      )}

      {/* 上部エリア：現在のパーティー枠（4人分） */}
      <div className="party-edit-current" style={styles.currentPartySection}>
        <div className="party-edit-section-label" style={styles.sectionLabel}>
          編成中のパーティ ({draftPartyIds.length} / 4) 
          <span className="party-edit-hint" style={styles.hintText}>※タップで外す</span>
        </div>
        <div className="party-edit-slots" style={styles.slotsGrid}>
          {partySlots.map((member, index) => (
            <div
              key={index}
              className={`party-edit-slot ${member ? "party-edit-slot-filled" : "party-edit-slot-empty"}`}
              style={member ? styles.slotFilled : styles.slotEmpty}
              onClick={() => member && toggleDraftMember(member.id)}
            >
              {member ? (
                <>
                  <div style={styles.slotIndex}>LV{member.level}</div>
                  <img
                    src={member.image}
                    alt={member.name}
                    className="party-edit-slot-image"
                    style={styles.slotImage}
                  />
                  <div style={styles.slotName}>{member.name}</div>
                </>
              ) : (
                <div style={styles.emptyText}>空き枠</div>
              )}
            </div>
          ))}
        </div>
      </div>

      <hr className="party-edit-divider" style={styles.divider} />

      {/* 中部エリア：所持キャラクター一覧 */}
      <div className="party-edit-roster" style={styles.rosterSection}>
        <div className="party-edit-section-label" style={styles.sectionLabel}>
          所持キャラクター 
          <span className="party-edit-hint" style={styles.hintText}>※タップで編成 / 詳細で能力確認</span>
        </div>
        <div className="party-edit-roster-grid" style={styles.rosterGrid}>
          {player.ownedCharacterIds.map((id: string) => {
            const char = getCharacterStats(player, id, gameData);
            const isInParty = draftPartyIds.includes(id);
            const count = player.characterCounts[id] ?? 1;
            return (
              <div
                key={id}
                className="party-edit-card"
                style={{
                  ...styles.rosterCard,
                  borderColor: isInParty ? "#e6b800" : "#533483",
                  backgroundColor: isInParty ? "#22294a" : "#16213e",
                }}
                onClick={() => toggleDraftMember(id)}
              >
                {isInParty && <div style={styles.inPartyBadge}>編成中</div>}
                <div style={styles.rosterLevel}>LV {char.level}</div>

                <div className="party-edit-sprite-box" style={styles.spriteBox}>
                  <img
                    src={char.image}
                    alt={char.name}
                    className="party-edit-roster-image"
                    style={styles.rosterImage}
                  />
                  <span style={styles.countBadge}>×{count}</span>
                </div>

                <div style={styles.rosterName}>{char.name}</div>
                <button
                  type="button"
                  style={styles.detailMiniBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCharId(id);
                  }}
                >
                  詳細
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 下部固定フッター：保存ボタン */}
      <div className="party-edit-footer" style={styles.footer}>
        <div style={styles.unsavedNotice}>
          {hasUnsavedChanges
            ? "● 未保存の変更があります"
            : "現在の編成は保存済みです"}
        </div>
        <button
          type="button"
          className="party-edit-save-button"
          style={
            hasUnsavedChanges ? styles.saveButtonActive : styles.saveButtonSaved
          }
          onClick={handleSave}
        >
          {hasUnsavedChanges ? "編成を保存する" : "保存済み"}
        </button>
      </div>

      {/* キャラクター詳細モーダル */}
      {selectedChar && (
        <div style={styles.modalOverlay} onClick={() => setSelectedCharId(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <img
                src={selectedChar.image}
                alt={selectedChar.name}
                style={styles.modalImage}
              />
              <div>
                <div style={styles.modalLevel}>LV {selectedChar.level}</div>
                <h2 style={styles.modalName}>{selectedChar.name}</h2>
              </div>
            </div>

            <div style={styles.statsBox}>
              <div style={styles.statRow}>
                <span>HP</span>
                <strong>{selectedChar.maxHp}</strong>
              </div>
              <div style={styles.statRow}>
                <span>MP</span>
                <strong>{selectedChar.maxMp}</strong>
              </div>
              <div style={styles.statRow}>
                <span>攻撃</span>
                <strong>{selectedChar.attack}</strong>
              </div>
              <div style={styles.statRow}>
                <span>防御</span>
                <strong>{selectedChar.defense}</strong>
              </div>
            </div>

            <div style={styles.spellsBox}>
              <div style={styles.spellsTitle}>✨ 保有スキル</div>
              {selectedChar.skills.length > 0 ? (
                selectedChar.skills.map((skillId) => {
                  const skill = gameData?.skills[skillId];
                  if (!skill) return null;
                  return (
                    <div key={skillId} style={styles.spellItem}>
                      <div style={styles.spellName}>
                        {skill.name}（消費MP: {skill.mp_cost} / 威力:{" "}
                        {skill.power}）
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={styles.spellEmpty}>まだスキルを覚えていません</div>
              )}
            </div>

            <div style={styles.modalActions}>
              <button
                type="button"
                style={
                  draftPartyIds.includes(selectedChar.id)
                    ? styles.removeButton
                    : styles.addButton
                }
                onClick={() => {
                  toggleDraftMember(selectedChar.id);
                  setSelectedCharId(null);
                }}
              >
                {draftPartyIds.includes(selectedChar.id)
                  ? "パーティから外す"
                  : "パーティに入れる"}
              </button>
              <button
                type="button"
                style={styles.closeButton}
                onClick={() => setSelectedCharId(null)}
              >
                閉じる
              </button>
            </div>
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
    backgroundColor: "#1a1525",
    color: "#fff",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px",
    backgroundColor: "#16213e",
    borderBottom: "2px solid #e94560",
  },
  homeButton: {
    backgroundColor: "#333",
    color: "#fff",
    textDecoration: "none",
    fontSize: "13px",
    fontWeight: "bold",
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #fff",
  },
  title: {
    fontSize: "18px",
    fontWeight: "bold",
    color: "#e94560",
  },
  toast: {
    position: "absolute" as const,
    top: "68px",
    left: "50%",
    transform: "translateX(-50%)",
    backgroundColor: "rgba(0, 0, 0, 0.9)",
    color: "#ffe066",
    border: "1px solid #e6b800",
    padding: "6px 14px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: "bold",
    zIndex: 50,
    whiteSpace: "nowrap" as const,
  },
  currentPartySection: {
    padding: "16px 16px 8px",
  },
  sectionLabel: {
    fontSize: "13px",
    fontWeight: "bold",
    color: "#eee",
    marginBottom: "10px",
  },
  hintText: {
    fontSize: "11px",
    color: "#aaa",
    fontWeight: "normal",
  },
  slotsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "8px",
  },
  slotFilled: {
    position: "relative" as const,
    backgroundColor: "#0f3460",
    border: "2px solid #e6b800",
    borderRadius: "8px",
    padding: "8px 4px",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    height: "96px",
    cursor: "pointer",
  },
  slotIndex: {
    position: "absolute" as const,
    top: "4px",
    left: "6px",
    fontSize: "10px",
    fontWeight: "bold",
    color: "#e6b800",
  },
  slotEmpty: {
    backgroundColor: "rgba(255,255,255,0.05)",
    border: "2px dashed #555",
    borderRadius: "8px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "96px",
  },
  slotImage: {
    width: "48px",
    height: "48px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    marginBottom: "4px",
  },
  slotName: {
    fontSize: "11px",
    fontWeight: "bold",
    textAlign: "center" as const,
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
    width: "100%",
  },
  emptyText: {
    fontSize: "11px",
    color: "#777",
  },
  divider: {
    border: "none",
    borderTop: "2px solid #533483",
    margin: "12px 16px",
  },
  rosterSection: {
    flex: 1,
    padding: "0 16px 16px",
    overflowY: "auto" as const,
  },
  rosterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "8px",
  },
  rosterCard: {
    position: "relative" as const,
    border: "2px solid #533483",
    borderRadius: "8px",
    padding: "6px 4px",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    cursor: "pointer",
  },
  inPartyBadge: {
    position: "absolute" as const,
    top: "-6px",
    right: "-4px",
    backgroundColor: "#e6b800",
    color: "#111",
    fontSize: "9px",
    fontWeight: "bold",
    padding: "2px 4px",
    borderRadius: "4px",
    zIndex: 2,
  },
  rosterLevel: {
    alignSelf: "flex-start",
    fontSize: "9px",
    fontWeight: "bold",
    color: "#9ef0ff",
    marginBottom: "2px",
  },
  spriteBox: {
    position: "relative" as const,
    width: "44px",
    height: "44px",
    marginBottom: "4px",
  },
  rosterImage: {
    width: "44px",
    height: "44px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
  },
  countBadge: {
    position: "absolute" as const,
    right: "-4px",
    bottom: "-2px",
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    color: "#7dff9b",
    border: "1px solid #4caf50",
    borderRadius: "4px",
    padding: "0 4px",
    fontSize: "9px",
    fontWeight: "bold",
    lineHeight: 1.3,
  },
  rosterName: {
    fontSize: "11px",
    fontWeight: "bold",
    textAlign: "center" as const,
    marginBottom: "4px",
    whiteSpace: "nowrap" as const,
    overflow: "hidden",
    textOverflow: "ellipsis",
    width: "100%",
  },
  detailMiniBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    color: "#fff",
    border: "1px solid rgba(255, 255, 255, 0.4)",
    borderRadius: "4px",
    fontSize: "10px",
    padding: "2px 8px",
    cursor: "pointer",
  },
  footer: {
    padding: "12px 16px 20px",
    backgroundColor: "#16213e",
    borderTop: "2px solid #533483",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "8px",
  },
  unsavedNotice: {
    fontSize: "12px",
    color: "#ffe066",
    fontWeight: "bold",
  },
  saveButtonActive: {
    width: "100%",
    padding: "14px",
    backgroundColor: "#e6b800",
    color: "#111",
    border: "2px solid #fff",
    borderRadius: "10px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(230, 184, 0, 0.4)",
  },
  saveButtonSaved: {
    width: "100%",
    padding: "14px",
    backgroundColor: "#2e3654",
    color: "#aaa",
    border: "2px solid #533483",
    borderRadius: "10px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  modalOverlay: {
    position: "fixed" as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.75)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    padding: "20px",
  },
  modalContent: {
    backgroundColor: "#0f3460",
    border: "3px solid #fff",
    borderRadius: "12px",
    padding: "20px",
    width: "100%",
    maxWidth: "340px",
    boxShadow: "0 8px 24px rgba(0,0,0,0.8)",
  },
  modalHeader: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    marginBottom: "16px",
  },
  modalImage: {
    width: "64px",
    height: "64px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    backgroundColor: "#16213e",
    borderRadius: "8px",
    padding: "4px",
    border: "1px solid #533483",
  },
  modalLevel: {
    fontSize: "12px",
    color: "#ffcc00",
    fontWeight: "bold",
  },
  modalName: {
    fontSize: "20px",
    fontWeight: "bold",
    margin: 0,
  },
  statsBox: {
    backgroundColor: "#16213e",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "12px",
    display: "flex",
    justifyContent: "space-around",
    border: "1px solid #533483",
  },
  statRow: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    fontSize: "13px",
  },
  spellsBox: {
    backgroundColor: "#16213e",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "16px",
    border: "1px solid #533483",
  },
  spellsTitle: {
    fontSize: "13px",
    fontWeight: "bold",
    color: "#4caf50",
    marginBottom: "8px",
  },
  spellItem: {
    marginBottom: "6px",
  },
  spellName: {
    fontSize: "13px",
    fontWeight: "bold",
  },
  spellEmpty: {
    fontSize: "11px",
    color: "#ccc",
  },
  modalActions: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
  },
  addButton: {
    backgroundColor: "#e6b800",
    color: "#111",
    border: "none",
    borderRadius: "8px",
    padding: "12px",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  removeButton: {
    backgroundColor: "#e94560",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    padding: "12px",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  closeButton: {
    backgroundColor: "#333",
    color: "#fff",
    border: "1px solid #777",
    borderRadius: "8px",
    padding: "10px",
    fontSize: "14px",
    cursor: "pointer",
  },
};