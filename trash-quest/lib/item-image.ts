export const defaultItemImageUrl = "/img/potion-small.png";

export function getItemImageUrl(imageUrl: string): string {
  return imageUrl || defaultItemImageUrl;
}
