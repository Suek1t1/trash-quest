"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

import {
  CHARACTERS,
  type CharacterDefinition,
  type CharacterId,
} from "@/lib/data/characters";
import { SKILLS, SKILL_IDS, type SkillId } from "@/lib/data/skills";
import { savePlayer, updatePartyIds } from "@/lib/player";
import { usePlayer } from "@/lib/use-player";

export default function PartyEditPage() {
  const player = usePlayer();

  // 編集中の一時パーティID配列（最大4人）
  const [draftPartyIds, setDraftPartyIds] = useState<CharacterId[]>(["hero"]);
  // 詳細モーダル表示用のキャラクターID
  const [selectedCharId, setSelectedCharId] = useState<CharacterId | null>(null);
  // 通知メッセージ
  const [toastMessage, setToastMessage] = useState<string>("");

  // ストアの partyIds が読み込まれたら編集中ステートに反映
  useEffect(() => {
    if (player.partyIds && player.partyIds.length > 0) {
      setDraftPartyIds(player.partyIds);
    }
  }, [player.partyIds]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 2200);
  };

  // 未保存の変更があるか判定
  const hasUnsavedChanges =
    JSON.stringify(draftPartyIds) !== JSON.stringify(player.partyIds);

  // キャラクターIDから最新ステータス・スキル付きの表示用データを組み立てる
  const getCharacterInfo = (id: CharacterId): CharacterDefinition => {
    const base = CHARACTERS[id] ?? CHARACTERS.hero;
    if (id === "hero") {
      return {
        ...base,
        maxHp: player.maxHp,
        maxMp: player.maxMp,
        attack: player.attack,
        defense: player.defense,
        skills: player.unlockedSkills.filter((s): s is SkillId =>
          SKILL_IDS.includes(s as SkillId),
        ),
      };
    }
    return base;
  };

  // 編集中パーティへの追加・解除（まだストアには保存しない）
  const toggleDraftMember = (id: CharacterId) => {
    const char = getCharacterInfo(id);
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

  // 保存ボタン押下時の処理（lib/player.ts の共通ストアへ保存）
  const handleSave = () => {
    const updatedPlayer = updatePartyIds(player, draftPartyIds);
    savePlayer(updatedPlayer);
    showToast("✅ パーティ編成を保存しました！");
  };

  // 4枠分のスロット配列を作成
  const partySlots: (CharacterDefinition | null)[] = [0, 1, 2, 3].map((idx) => {
    const id = draftPartyIds[idx];
    return id ? getCharacterInfo(id) : null;
  });

  const selectedChar = selectedCharId ? getCharacterInfo(selectedCharId) : null;

  return (
    <div style={styles.container}>
      {/* 上部ヘッダー */}
      <div style={styles.header}>
        <Link href="/home" style={styles.homeButton}>
          🏠 ホーム
        </Link>
        <div style={styles.title}>パーティー編成</div>
        <div style={{ width: "70px" }}></div>
      </div>

      {/* 操作フィードバック通知 */}
      {toastMessage && <div style={styles.toast}>{toastMessage}</div>}

      {/* 上部エリア：現在のパーティー枠（4人分） */}
      <div style={styles.currentPartySection}>
        <div style={styles.sectionLabel}>
          編成中のパーティ ({draftPartyIds.length} / 4)　
          <span style={styles.hintText}>※タップで外す</span>
        </div>
        <div style={styles.slotsGrid}>
          {partySlots.map((member, index) => (
            <div
              key={index}
              style={member ? styles.slotFilled : styles.slotEmpty}
              onClick={() => member && toggleDraftMember(member.id)}
            >
              {member ? (
                <>
                  <div style={styles.slotIndex}>{index + 1}</div>
                  <img src={member.image} alt={member.name} style={styles.slotImage} />
                  <div style={styles.slotName}>{member.name}</div>
                </>
              ) : (
                <div style={styles.emptyText}>空き枠</div>
              )}
            </div>
          ))}
        </div>
      </div>

      <hr style={styles.divider} />

      {/* 中部エリア：所持キャラクター一覧（4列グリッド） */}
      <div style={styles.rosterSection}>
        <div style={styles.sectionLabel}>
          所持キャラクター　
          <span style={styles.hintText}>※タップで編成 / 詳細ボタンで能力確認</span>
        </div>
        <div style={styles.rosterGrid}>
          {player.ownedCharacterIds.map((id) => {
            const char = getCharacterInfo(id);
            const isInParty = draftPartyIds.includes(id);
            return (
              <div
                key={id}
                style={{
                  ...styles.rosterCard,
                  borderColor: isInParty ? "#e6b800" : "#533483",
                  backgroundColor: isInParty ? "#22294a" : "#16213e",
                }}
                onClick={() => toggleDraftMember(id)}
              >
                {isInParty && <div style={styles.inPartyBadge}>編成中</div>}
                <img src={char.image} alt={char.name} style={styles.rosterImage} />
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
      <div style={styles.footer}>
        <div style={styles.unsavedNotice}>
          {hasUnsavedChanges
            ? "● 未保存の変更があります"
            : "現在の編成は保存済みです"}
        </div>
        <button
          type="button"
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
              <img src={selectedChar.image} alt={selectedChar.name} style={styles.modalImage} />
              <div>
                <div style={styles.modalRole}>{selectedChar.role}</div>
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
              <div style={styles.spellsTitle}>✨ 保有魔法・スキル</div>
              {selectedChar.skills.length > 0 ? (
                selectedChar.skills.map((skillId) => {
                  const skill = SKILLS[skillId];
                  if (!skill) return null;
                  return (
                    <div key={skillId} style={styles.spellItem}>
                      <div style={styles.spellName}>
                        {skill.icon} {skill.name}（消費MP: {skill.mpCost}）
                      </div>
                      <div style={styles.spellDesc}>{skill.description}</div>
                    </div>
                  );
                })
              ) : (
                <div style={styles.spellDesc}>まだ魔法を覚えていません</div>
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
    padding: "8px 4px 6px",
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
  },
  rosterImage: {
    width: "42px",
    height: "42px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    marginBottom: "4px",
  },
  rosterName: {
    fontSize: "11px",
    fontWeight: "bold",
    textAlign: "center" as const,
    marginBottom: "4px",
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
  modalRole: {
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
  spellDesc: {
    fontSize: "11px",
    color: "#ccc",
    paddingLeft: "12px",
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
