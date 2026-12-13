import { localStatus, requireCliV3, runLocalCli, runNode } from "./local-stack.mjs";

try {
  requireCliV3();
  switch (process.argv[2]) {
    case "start":
      runLocalCli("start");
      console.log("Local Supabaseを起動しました。");
      break;
    case "stop":
      runLocalCli("stop");
      console.log("Local Supabaseを停止しました。データは保持されています。");
      break;
    case "setup":
      runLocalCli("start");
      localStatus();
      // CLI v3 targets the local stack unless --remote is explicitly passed.
      runLocalCli("db", "push");
      runLocalCli("db", "query", "--file", "supabase/seed.sql");
      console.log("ローカルのMigrationと初期マスタを確認しました。");
      break;
    case "dev":
    case "build": {
      const { url, key } = localStatus();
      const args = process.argv[2] === "dev" ? ["dev", "--hostname", "127.0.0.1"] : ["build"];
      runNode(["node_modules/next/dist/bin/next", ...args], {
        NEXT_PUBLIC_SUPABASE_URL: url,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
      });
      break;
    }
    default:
      throw new Error("start、stop、setup、dev、build のいずれかを指定してください。");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
