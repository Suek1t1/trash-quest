import assert from "node:assert/strict";
import test from "node:test";
import { localCliHint, runLocalCli, verifyMasterPermissions } from "../local-stack.mjs";

test("ローカルCLIの診断は原因を示し、CLIの生出力を含めない", () => {
  const cases = [
    [{ error: { code: "EPERM" } }, /実行権限/],
    [{ stderr: "Cannot connect to Docker daemon at unix:///var/run/docker.sock" }, /Docker.*ソケット/],
    [{ stderr: "port is already allocated" }, /ポート.*競合/],
    [{ stdout: "bad foreign key (SQLSTATE 23503)" }, /外部キー.*23503/],
    [{ stderr: "migration versions not found in local migrations directory" }, /Migration履歴/],
  ];
  const secret = "fixture-that-must-not-appear-in-logs";
  for (const [result, expected] of cases) {
    const hint = localCliHint({ ...result, stdout: `${result.stdout ?? ""}\nTOKEN=${secret}` });
    assert.match(hint, expected);
    assert.ok(!hint.includes(secret));
  }
});

test("ローカルCLIは別プロジェクトを選ぶ引数でプロセスを起動しない", () => {
  for (const flag of ["--remote", "--remote=prod", "--linked", "--project-ref=prod", "--db-url=prod", "--workdir=other", "--stack=other"]) {
    assert.throws(() => runLocalCli("db", "query", flag), /ローカルスタックだけ/);
  }
});

test("権限監査は全11マスタの合格を要求する", () => {
  const rows = Array.from({ length: 11 }, (_, index) => ({ name: `master_${index}`, passed: true }));
  assert.equal(verifyMasterPermissions(JSON.stringify({ rows })), 11);
  assert.throws(() => verifyMasterPermissions(JSON.stringify({ rows: rows.slice(1) })), /全11マスタ/);
  const failed = [...rows.slice(1), { name: "skills", passed: false }];
  assert.throws(() => verifyMasterPermissions(JSON.stringify({ rows: failed })), /不合格.*skills/);
  assert.throws(() => verifyMasterPermissions("invalid JSON"), /JSON として読み取れません/);
});
