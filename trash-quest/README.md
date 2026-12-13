# TrashQuest

現実の片付けをRPGの進行につなげるWebアプリ。

## ローカル開発

Node.js 22以降、Docker DesktopなどのローカルDocker、[Supabase CLI v3](https://supabase.com/docs/guides/local-development) を用意する。Dockerを起動し、このアプリディレクトリで実行する。

```bash
npm ci
npm run local:setup
npm run local:dev
```

`local:setup` は、未適用のMigrationと不足している初期マスタを適用し、ローカルのテストユーザーを用意する。初期化やDBの作り直しなしで再実行できる。開発サーバーは [ゲーム画面](http://127.0.0.1:3000) と [管理者ログイン](http://127.0.0.1:3000/admin/login) を提供する。ログインには `supabase/.local/test-accounts.json` の `admin` を使う。このファイルはGitの対象外。

| コマンド | 用途 |
|---|---|
| `npm run local:doctor` | Node.js・Supabase CLIのバージョンとローカルスタックの接続情報を確認 |
| `npm run local:start` | 保存済みのローカルSupabaseを起動 |
| `npm run local:stop` | データを保持してローカルSupabaseを停止 |
| `npm run local:dev` | ローカルSupabaseに接続するNext.js開発サーバーを起動 |
| `npm test` | Supabaseへの接続が不要な単体テスト |
| `npm run local:test` | ローカルSupabaseでマスタの認可・参照制約・Storageの結合テスト |
| `npx next typegen && npx tsc --noEmit` | ルート型を生成して型チェック |
| `npm run local:build` | ローカルの公開接続情報でNext.jsをビルド |

`local:dev` と `local:build` は公開接続情報をローカルCLIから取得するため、手動で `.env.local` を作成する必要はない。ゲームマスタの取得記録、旧スキーマの検証、管理画面の確認手順は [Supabaseの手順](supabase/README.md) を参照。
