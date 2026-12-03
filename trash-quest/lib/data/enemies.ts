// 敵の定義
export type EnemyDefinition = {
  enemy_id: string;
  name: string;
  image_url: string;
  base_max_hp: number;
  base_attack: number;
  base_defense: number;
};

export const FLOORS: EnemyDefinition[] = [
  {
    enemy_id: "slime",
    name: "スライム",
    image_url: "/img/enemy/slime.png",
    base_max_hp: 50,
    base_attack: 14,
    base_defense: 2,
  },
  {
    enemy_id: "goblin",
    name: "ゴブリン",
    image_url: "/img/enemy/goblin.png",
    base_max_hp: 120,
    base_attack: 40,
    base_defense: 14,
  },
  {
    enemy_id: "dark_hero",
    name: "闇の勇者",
    image_url: "/img/enemy/dark_hero.png",
    base_max_hp: 320,
    base_attack: 38,
    base_defense: 15,
  },
];

// enemy_id から敵定義を引くためのマップ
export const ENEMIES_BY_ID: Record<string, EnemyDefinition> = Object.fromEntries(
  FLOORS.map((enemy) => [enemy.enemy_id, enemy])
);

// 将来的に PNG -> GIF へ一括切り替えしやすくするためのヘルパー
// 今は useGif = false なので元の image_url（.png）をそのまま返す
export function resolveEnemyImageUrl(
  imageUrl: string,
  useGif = false
): string {
  if (!useGif) return imageUrl;
  return imageUrl.replace(/\.png$/i, ".gif");
}