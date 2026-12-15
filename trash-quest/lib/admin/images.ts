export const gameAssetsBucket = "game-assets";
export const maxGameImageBytes = 4 * 1024 * 1024;
export const gameImageMimes = ["image/gif", "image/png", "image/jpeg", "image/webp"] as const;

type GameImage = { mime: (typeof gameImageMimes)[number]; extension: string };

export function acceptsGameImageSize(bytes: number) {
  return bytes > 0 && bytes <= maxGameImageBytes;
}

function matches(bytes: Uint8Array, signature: number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export function detectGameImage(bytes: Uint8Array): GameImage | null {
  if (matches(bytes, [71, 73, 70, 56]) && [55, 57].includes(bytes[4]) && bytes[5] === 97) {
    return { mime: "image/gif", extension: "gif" };
  }
  if (matches(bytes, [137, 80, 78, 71, 13, 10, 26, 10])) {
    return { mime: "image/png", extension: "png" };
  }
  if (matches(bytes, [255, 216, 255])) return { mime: "image/jpeg", extension: "jpg" };
  if (matches(bytes, [82, 73, 70, 70]) && matches(bytes, [87, 69, 66, 80, 86, 80, 56], 8)
      && [32, 76, 88].includes(bytes[15])) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

export async function validateGameImageFile(file: File): Promise<{ kind: GameImage } | { error: string }> {
  if (file.size === 0) return { error: "選択した画像ファイルは空です。" };
  if (!acceptsGameImageSize(file.size)) return { error: "画像ファイルの容量が上限の4 MiBを超えています。" };

  let header: ArrayBuffer;
  try {
    header = await file.slice(0, 16).arrayBuffer();
  } catch {
    return { error: "画像ファイルを読み込めませんでした。ファイルを選び直してください。" };
  }

  const kind = detectGameImage(new Uint8Array(header));
  if (!kind) return { error: "画像の内容がGIF・PNG・JPEG・WebPのいずれの形式にも一致しません。" };
  if (file.type && file.type !== "application/octet-stream" && file.type !== kind.mime) {
    return { error: "選択した画像ファイルの種類と実際の画像形式が一致しません。" };
  }
  return { kind };
}

function loopback(hostname: string) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

export function isGameImageUrl(value: string) {
  if (!value || /[\s\\]/.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  const url = URL.canParse(value) ? new URL(value) : null;
  return !!url && !url.username && !url.password
    && (url.protocol === "https:" || (url.protocol === "http:" && loopback(url.hostname)));
}

export function isGameAssetUploadTarget(supabaseUrl: string, hosts: (string | null)[], development: boolean) {
  const backend = URL.canParse(supabaseUrl) ? new URL(supabaseUrl) : null;
  if (!backend || !["http:", "https:"].includes(backend.protocol)) return false;
  const localRequest = hosts.some((host) => {
    const url = host ? `http://${host}` : "";
    const hostname = URL.canParse(url) ? new URL(url).hostname : undefined;
    return hostname ? loopback(hostname.toLowerCase().replace(/\.$/, "")) : false;
  });
  return !(development || localRequest) || loopback(backend.hostname);
}
