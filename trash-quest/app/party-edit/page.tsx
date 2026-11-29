"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

// キャラクターデータの型定義
export type Character = {
  id: string;
  name: string;
  role: string;
  image: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  spells: { name: string; desc: string }[];
};

// 所持キャラクターのマスターデータ（今後ガチャ等で増える想定）
const ALL_CHARACTERS: Character[] = [
  {
    id: "hero",
    name: "勇者",
    role: "戦士",
    image: "/img/hero.png",
    hp: 100,
    maxHp: 100,
    mp: 30,
    maxMp: 30,
    atk: 25,
    spells: [
      { name: "ギガスラッシュ", desc: "敵単体に雷属性の中ダメージ" },
      { name: "ホイミ", desc: "味方単体のHPを小回復" },
    ],
  },
  {
    id: "mage",
    name: "黒魔導士",
    role: "魔法使い",
    image: "/img/hero.png",
    hp: 70,
    maxHp: 70,
    mp: 90,
    maxMp: 90,
    atk: 10,
    spells: [
      { name: "ファイア", desc: "敵単体に炎属性の大ダメージ" },
      { name: "ブリザド", desc: "敵単体に氷属性の大ダメージ" },
    ],
  },
  {
    id: "healer",
    name: "白魔導士",
    role: "僧侶",
    image: "/img/hero.png",
    hp: 80,
    maxHp: 80,
    mp: 80,
    maxMp: 80,
    atk: 12,
    spells: [
      { name: "ヒール", desc: "味方全体のHPを中回復" },
      { name: "プロテス", desc: "味方全体の防御力をアップ" },
    ],
  },
  {
    id: "thief",
    name: "盗賊",
    role: "スピード",
    image: "/img/hero.png",
    hp: 85,
    maxHp: 85,
    mp: 40,
    maxMp: 40,
    atk: 22,
    spells: [
      { name: "ぬすむ", desc: "敵からアイテムやゴールドを奪う" },
    ],
  },
  {
    id: "knight",
    name: "重装騎士",
    role: "タンク",
    image: "/img/hero.png",
    hp: 140,
    maxHp: 140,
    mp: 20,
    maxMp: 20,
    atk: 18,
    spells: [
      { name: "かばう", desc: "味方への攻撃を代わりに受ける" },
    ],
  },
];

export default function PartyEditPage() {
  const [party, setParty] = useState<Character[]>([]);
  const [selectedChar, setSelectedChar] = useState<Character | null>(null);

  useEffect(() => {
    const savedParty = localStorage.getItem("player_party");
    if (savedParty) {
      try {
        setParty(JSON.parse(savedParty));
      } catch {
        setParty([ALL_CHARACTERS[0]]);
      }
    } else {
      setParty([ALL_CHARACTERS[0]]);
    }
  }, []);

  const updateParty = (newParty: Character[]) => {
    setParty(newParty);
    localStorage.setItem("player_party", JSON.stringify(newParty));
  };

  const togglePartyMember = (char: Character) => {
    const isAlreadyInParty = party.some((m) => m.id === char.id);
    if (isAlreadyInParty) {
      if (party.length <= 1) {
        alert("パーティには最低1人のメンバーが必要です！");
        return;
      }
      updateParty(party.filter((m) => m.id !== char.id));
    } else {
      if (party.length >= 4) {
        alert("パーティは最大4人までです！先に誰かを外してください。");
        return;
      }
      updateParty([...party, char]);
    }
    setSelectedChar(null);
  };

  const partySlots: (Character | null)[] = [
    party[0] || null,
    party[1] || null,
    party[2] || null,
    party[3] || null,
  ];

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

      {/* 上部エリア：現在のパーティー枠（4人分） */}
      <div style={styles.currentPartySection}>
        <div style={styles.sectionLabel}>現在のパーティ ({party.length} / 4)</div>
        <div style={styles.slotsGrid}>
          {partySlots.map((member, index) => (
            <div
              key={index}
              style={member ? styles.slotFilled : styles.slotEmpty}
              onClick={() => member && setSelectedChar(member)}
            >
              {member ? (
                <>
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

      {/* 区切り線 */}
      <hr style={styles.divider} />

      {/* 下部エリア：所持キャラクター一覧（4列グリッド） */}
      <div style={styles.rosterSection}>
        <div style={styles.sectionLabel}>キャラクター一覧（タップで詳細）</div>
        <div style={styles.rosterGrid}>
          {ALL_CHARACTERS.map((char) => {
            const isInParty = party.some((m) => m.id === char.id);
            return (
              <div
                key={char.id}
                style={{
                  ...styles.rosterCard,
                  borderColor: isInParty ? "#e6b800" : "#533483",
                }}
                onClick={() => setSelectedChar(char)}
              >
                {isInParty && <div style={styles.inPartyBadge}>編成中</div>}
                <img src={char.image} alt={char.name} style={styles.rosterImage} />
                <div style={styles.rosterName}>{char.name}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* キャラクター詳細モーダル */}
      {selectedChar && (
        <div style={styles.modalOverlay} onClick={() => setSelectedChar(null)}>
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
                <span>HP:</span>
                <strong>{selectedChar.maxHp}</strong>
              </div>
              <div style={styles.statRow}>
                <span>MP:</span>
                <strong>{selectedChar.maxMp}</strong>
              </div>
              <div style={styles.statRow}>
                <span>攻撃力:</span>
                <strong>{selectedChar.atk}</strong>
              </div>
            </div>

            <div style={styles.spellsBox}>
              <div style={styles.spellsTitle}>✨ 保有魔法・スキル</div>
              {selectedChar.spells.map((spell, idx) => (
                <div key={idx} style={styles.spellItem}>
                  <div style={styles.spellName}>▶ {spell.name}</div>
                  <div style={styles.spellDesc}>{spell.desc}</div>
                </div>
              ))}
            </div>

            <div style={styles.modalActions}>
              <button
                style={
                  party.some((m) => m.id === selectedChar.id)
                    ? styles.removeButton
                    : styles.addButton
                }
                onClick={() => togglePartyMember(selectedChar)}
              >
                {party.some((m) => m.id === selectedChar.id)
                  ? "パーティから外す"
                  : "パーティに入れる"}
              </button>
              <button style={styles.closeButton} onClick={() => setSelectedChar(null)}>
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// スタイル定義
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
  currentPartySection: {
    padding: "16px 16px 8px",
  },
  sectionLabel: {
    fontSize: "13px",
    fontWeight: "bold",
    color: "#ccc",
    marginBottom: "10px",
  },
  slotsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "8px",
  },
  slotFilled: {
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
    padding: "0 16px 20px",
    overflowY: "auto" as const,
  },
  rosterGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "8px",
  },
  rosterCard: {
    position: "relative" as const,
    backgroundColor: "#16213e",
    border: "2px solid #533483",
    borderRadius: "8px",
    padding: "8px 4px",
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
    width: "44px",
    height: "44px",
    objectFit: "contain" as const,
    imageRendering: "pixelated" as const,
    marginBottom: "4px",
  },
  rosterName: {
    fontSize: "11px",
    fontWeight: "bold",
    textAlign: "center" as const,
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
