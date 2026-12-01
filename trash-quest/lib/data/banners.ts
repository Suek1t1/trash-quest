export type EventBannerRecord = {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  href: string;
  accent: string;
  imageUrl: string;
  isActive: boolean;
  sortOrder: number;
};

export const EVENT_BANNERS: EventBannerRecord[] = [
  {
    id: "banner_mirror_corridor",
    badge: "EVENT",
    title: "鏡影の回廊 特別編 — ハーフアニバーサリー前夜祭！",
    subtitle: "特別なクエストと報酬をチェック",
    href: "/clean",
    accent: "#b197fc",
    imageUrl: "/img/event/event-1.jpeg",
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "banner_pickup_raftalia",
    badge: "PICKUP",
    title: "森の守り人 ラフタリア ★5 ピックアップ",
    subtitle: "新登場！確率UP中の仲間召喚ガチャへ",
    href: "/gacha",
    accent: "#ffa94d",
    imageUrl: "/img/event/event-2.jpeg",
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "banner_phantom_troupe",
    badge: "PICKUP",
    title: "闇に蠢く影 幻影旅団 ピックアップ",
    subtitle: "★5確率UP！新登場キャラクターをチェック",
    href: "/gacha",
    accent: "#ff6b8b",
    imageUrl: "/img/event/event-3.jpeg",
    isActive: true,
    sortOrder: 3,
  },
];

export function getActiveBanners(): EventBannerRecord[] {
  return EVENT_BANNERS.filter((b) => b.isActive).sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
}