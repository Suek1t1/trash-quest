export const adminSections = {
  skills: {
    href: "/admin/skills",
    label: "スキル管理",
    name: "スキル",
    description: "威力・消費MP・習得レベルを調整します。",
    games: [{ href: "/rpg", label: "戦闘画面" }],
  },
  items: {
    href: "/admin/items",
    label: "アイテム管理",
    name: "アイテム",
    description: "価格・回復効果・画像を管理します。",
    games: [{ href: "/shop", label: "ショップ" }],
  },
  characters: {
    href: "/admin/characters",
    label: "キャラクター管理",
    name: "キャラクター",
    description: "基礎ステータス・画像・習得スキルを管理します。",
    gameNote: "キャラクターを編成・強化画面で確認するには、プレイヤーが所持している必要があります。",
    games: [
      { href: "/party-edit", label: "編成画面" },
      { href: "/enhance", label: "強化画面" },
    ],
  },
} as const;

export type AdminSection = keyof typeof adminSections;
