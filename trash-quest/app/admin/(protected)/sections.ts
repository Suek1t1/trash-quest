export const adminSections = {
  skills: {
    label: "スキル管理",
    games: [{ href: "/rpg", label: "戦闘" }],
  },
  items: {
    label: "アイテム管理",
    games: [{ href: "/shop", label: "ショップ" }],
  },
  characters: {
    label: "キャラクター管理",
    games: [
      { href: "/party-edit", label: "パーティ編成" },
      { href: "/enhance", label: "キャラクター強化" },
    ],
  },
} as const;
