import { localStatus, requireCliV3, runLocalCli, runNode, verifyMasterPermissions } from "./local-stack.mjs";

try {
  const command = process.argv[2];
  if (command === "doctor") console.log(`Node.js ${process.version}`);
  const cliVersion = requireCliV3();
  switch (command) {
    case "doctor": {
      console.log(`Supabase CLI ${cliVersion}`);
      const { url } = localStatus();
      console.log(`Local Supabase ${url} (API・DBともループバック)`);
      break;
    }
    case "start":
      runLocalCli("start");
      console.log("Local Supabaseを起動しました。");
      break;
    case "stop":
      runLocalCli("stop");
      console.log("Local Supabaseを停止しました。データは保持されています。");
      break;
    case "setup": {
      runLocalCli("start");
      const local = localStatus();
      // CLI v3 targets the local stack unless --remote is explicitly passed.
      runLocalCli("db", "push");
      runLocalCli("db", "query", "--file", "supabase/seed.sql");
      const { ensureLocalTestAccounts } = await import("./local-accounts.mjs");
      await ensureLocalTestAccounts(local);
      console.log("初期マスタとテストアカウントを用意しました。資格情報は supabase/.local/test-accounts.json にあります。");
      break;
    }
    case "audit": {
      localStatus();
      const result = runLocalCli(
        "db", "query", "--read-only", "--agent", "yes", "--output-format", "json",
        "--file", "supabase/tests/master-permissions.sql",
      );
      const count = verifyMasterPermissions(result);
      console.log(`全 ${count} マスタの権限監査に合格しました。`);
      break;
    }
    case "test": {
      const local = localStatus();
      const { ensureLocalTestAccounts } = await import("./local-accounts.mjs");
      const { admin, member } = await ensureLocalTestAccounts(local);
      runNode(["--test", "supabase/tests/admin-api.test.mjs"], {
        ADMIN_TEST_SUPABASE_URL: local.url,
        ADMIN_TEST_SUPABASE_KEY: local.key,
        ADMIN_TEST_EMAIL: admin.email,
        ADMIN_TEST_PASSWORD: admin.password,
        ADMIN_TEST_MEMBER_EMAIL: member.email,
        ADMIN_TEST_MEMBER_PASSWORD: member.password,
        ADMIN_TEST_MANAGED: "1",
      });
      break;
    }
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
      throw new Error("doctor、start、stop、setup、audit、dev、build、test のいずれかを指定してください。");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
