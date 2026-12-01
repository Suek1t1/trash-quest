"use client";

import Link from "next/link";
import { useState } from "react";

import { ITEMS, SKILLS, SKILL_IDS, type ItemId } from "@/lib/game";
import {
  getCharacterStats,
  savePlayer,
  updatePlayerName,
} from "@/lib/player";
import { usePlayer } from "@/lib/use-player";

export default function ProfilePage() {
  const player = usePlayer();
  const [nameInput, setNameInput] = useState(player.playerName);
  const [savedNotice, setSavedNotice] = useState("");

  const heroStats = getCharacterStats(player, "hero");
  const rankPct = Math.min(
    100,
    Math.round((player.playerExp / Math.max(1, player.playerExpToNext)) * 100),
  );

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = updatePlayerName(player, nameInput);
    savePlayer(updated);
    setNameInput(updated.playerName);
    setSavedNotice("プレイヤー名を保存しました");
    window.setTimeout(() => setSavedNotice(""), 2000);
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <Link href="/home" style={styles.backButton}>
          ◀ ホーム
        </Link>
        <div style={styles.title}>プレイヤープロフィール</div>
        <div style={{ width: "68px" }} />
      </header>

      <main style={styles.content}>
        {savedNotice && <div style={styles.toast}>{savedNotice}</div>}

        {/* プレイヤーアカウント＆ランク */}
        <section style={styles.card}>
          <div style={styles.profileTop}>
            <div style={styles.avatarCircle}>👤</div>
            <div style={styles.profileInfo}>
              <div style={styles.rankLine}>
                <strong>{player.playerName}</strong>
                <span style={styles.rankPill}>RANK LV.{player.playerLevel}</span>
              </div>
              <div style={styles.expTrack}>
                <div style={{ ...styles.expFill, width: `${rankPct}%` }} />
              </div>
              <div style={styles.expCaption}>
                Rank EXP {player.playerExp} / {player.playerExpToNext}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveName} style={styles.nameForm}>
            <input
              type="text"
              value={nameInput}
              maxLength={12}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="プレイヤー名（最大12文字）"
              style={styles.input}
            />
            <button type="submit" style={styles.saveBtn}>
              名前変更
            </button>
          </form>
        </section>

        {/* 累計プレイ統計（実績連動） */}
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>プレイ記録</h2>
          <div style={styles.statsGrid}>
            <div style={styles.statBox}>
              <span>累計お掃除</span>
              <strong>{player.stats.totalCleanups} 回</strong>
            </div>
            <div style={styles.statBox}>
              <span>累計ゴミ回収</span>
              <strong>{player.stats.totalTrashCollected} 個</strong>
            </div>
            <div style={styles.statBox}>
              <span>累計ガチャ</span>
              <strong>{player.stats.totalGachaPulls} 回</strong>
            </div>
            <div style={styles.statBox}>
              <span>最高到達階層</span>
              <strong>第{player.highestFloor}階層</strong>
            </div>
          </div>
        </section>

        {/* 勇者ステータス＆習得魔法 */}
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            勇者ステータス（LV.{heroStats.level}）
          </h2>
          <div style={styles.statsGrid}>
            <div style={styles.statBox}>
              <span>HP</span>
              <strong>{heroStats.maxHp}</strong>
            </div>
            <div style={styles.statBox}>
              <span>MP</span>
              <strong>{heroStats.maxMp}</strong>
            </div>
            <div style={styles.statBox}>
              <span>攻撃力</span>
              <strong>{heroStats.attack}</strong>
            </div>
            <div style={styles.statBox}>
              <span>防御力</span>
              <strong>{heroStats.defense}</strong>
            </div>
          </div>
          <div style={styles.skillLine}>
            習得魔法：
            {heroStats.skills.length > 0
              ? SKILL_IDS.filter((id) => heroStats.skills.includes(id))
                  .map((id) => `${SKILLS[id].icon} ${SKILLS[id].name}`)
                  .join(" / ")
              : "未習得"}
          </div>
        </section>

        {/* 所持アイテム */}
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>持ち物</h2>
          <div style={styles.invList}>
            {Object.entries(ITEMS).map(([id, item]) => {
              const itemId = id as ItemId;
              return (
                <div key={itemId} style={styles.invRow}>
                  <img src={item.image} alt="" style={styles.invIcon} />
                  <div style={styles.invText}>
                    <strong>{item.name}</strong>
                    <small style={styles.invDesc}>{item.description}</small>
                  </div>
                  <strong>×{player.inventory[itemId] ?? 0}</strong>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    width: "100%",
    maxWidth: "480px",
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
  content: {
    position: "relative" as const,
    padding: "14px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "12px",
  },
  toast: {
    textAlign: "center" as const,
    padding: "6px 12px",
    borderRadius: "999px",
    backgroundColor: "#1f3b2d",
    border: "1px solid #7cf6a3",
    color: "#7cf6a3",
    fontSize: "12px",
    fontWeight: "bold",
  },
  card: {
    backgroundColor: "#181f3b",
    border: "1px solid #3c497a",
    borderRadius: "12px",
    padding: "12px 14px",
  },
  profileTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    marginBottom: "10px",
  },
  avatarCircle: {
    width: "48px",
    height: "48px",
    borderRadius: "50%",
    backgroundColor: "#293361",
    border: "2px solid #ffe066",
    display: "grid",
    placeItems: "center",
    fontSize: "24px",
  },
  profileInfo: {
    flex: 1,
  },
  rankLine: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "15px",
    marginBottom: "4px",
  },
  rankPill: {
    fontSize: "11px",
    fontWeight: "bold",
    padding: "2px 8px",
    borderRadius: "999px",
    backgroundColor: "#5f3dc4",
    color: "#e5dbff",
  },
  expTrack: {
    height: "6px",
    borderRadius: "999px",
    backgroundColor: "#0c1020",
    overflow: "hidden",
  },
  expFill: {
    height: "100%",
    backgroundColor: "#7cf6a3",
  },
  expCaption: {
    fontSize: "10px",
    color: "#b8c0e0",
    marginTop: "3px",
  },
  nameForm: {
    display: "flex",
    gap: "8px",
  },
  input: {
    flex: 1,
    padding: "7px 10px",
    borderRadius: "8px",
    border: "1px solid #59689e",
    backgroundColor: "#0e1326",
    color: "#fff",
    fontSize: "13px",
  },
  saveBtn: {
    padding: "7px 12px",
    borderRadius: "8px",
    border: "none",
    backgroundColor: "#ffe066",
    color: "#111",
    fontSize: "12px",
    fontWeight: "bold",
    cursor: "pointer",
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
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 10px",
    borderRadius: "8px",
    backgroundColor: "#11162b",
    fontSize: "12px",
  },
  skillLine: {
    marginTop: "8px",
    padding: "8px 10px",
    borderRadius: "8px",
    backgroundColor: "#11162b",
    fontSize: "12px",
    color: "#dce2f7",
  },
  invList: {
    display: "grid",
    gap: "6px",
  },
  invRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "6px 10px",
    borderRadius: "8px",
    backgroundColor: "#11162b",
    fontSize: "12px",
  },
  invIcon: {
    width: "32px",
    height: "32px",
    objectFit: "contain" as const,
  },
  invText: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
  },
  invDesc: {
    fontSize: "10px",
    color: "#aab2d1",
  },
};