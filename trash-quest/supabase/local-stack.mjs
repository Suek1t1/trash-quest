import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

export const appDir = fileURLToPath(new URL("../", import.meta.url));

export function runLocalCli(...args) {
  const dockerHost = process.env.DOCKER_HOST;
  if (dockerHost && !/^(unix|npipe):\/\/\//.test(dockerHost)) {
    throw new Error("Dockerはローカルのソケットを使用してください。");
  }
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(SUPABASE_|PG[A-Z])/.test(name)),
  );
  const result = spawnSync("supabase", args, { cwd: appDir, env, encoding: "utf8" });
  if (result.error?.code === "ENOENT") {
    throw new Error("Supabase CLI v3をインストールしてください。");
  }
  if (result.status !== 0) {
    const dockerError = /docker|socket|permission denied/i.test(result.stderr ?? "");
    const cause = dockerError ? "Docker Desktopの起動とソケットへのアクセスを確認してください。" : "ローカルスタックの状態を確認してください。";
    throw new Error(`Supabase CLIが終了しました (${args.slice(0, 2).join(" ")}、終了コード ${result.status ?? "不明"})。${cause}`);
  }
  return result.stdout;
}

export function requireCliV3() {
  if (!/^3\.\d+\.\d+\b/m.test(runLocalCli("--version"))) {
    throw new Error("このコマンドはSupabase CLI v3を使用します。");
  }
}

function loopback(value, protocols, label) {
  const url = value ? URL.parse(value) : null;
  if (!url || !protocols.includes(url.protocol) || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    throw new Error(`ローカルSupabaseが返した ${label} はループバックURLではありません。`);
  }
  return url;
}

export function localStatus() {
  const status = parseEnv(runLocalCli("status", "-o", "env"));
  const api = loopback(status.API_URL, ["http:", "https:"], "API_URL");
  loopback(status.DB_URL, ["postgresql:", "postgres:"], "DB_URL");
  const key = status.PUBLISHABLE_KEY || status.ANON_KEY;
  if (!key) throw new Error("ローカルSupabaseの公開キーを取得できませんでした。");

  return { url: api.origin, key, secret: status.SECRET_KEY || status.SERVICE_ROLE_KEY };
}

export function runNode(args, env) {
  const result = spawnSync(process.execPath, args, {
    cwd: appDir,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? (result.signal === "SIGINT" ? 130 : 1);
}
