# TrashQuest

現実の片付けをRPGの進行につなげるWebアプリ。

## ローカル開発

[mise](https://mise.jdx.dev/getting-started.html) と Docker Desktop などのローカル Docker を用意する。Docker を起動し、`docker` コマンドが使えるターミナルで、リポジトリルートから実行する。

```bash
mise trust
mise install
mise run setup
mise run dev
```

mise は `mise.toml` で固定した Node.js 24.10.0 と Supabase CLI 3.6.0 を使い、タスクをアプリディレクトリ `trash-quest/` で実行する。`setup` は npm の依存関係をインストールし、未適用の Migration と不足している初期マスタを適用して、ローカルのテストユーザーを用意する。DB の初期化なしで再実行できる。

開発サーバーは [ゲーム画面](http://127.0.0.1:3000) と [管理者ログイン](http://127.0.0.1:3000/admin/login) を提供する。ログインには `trash-quest/supabase/.local/test-accounts.json` の `admin` を使う。このファイルは Git の対象外。Next.js を終了するには `Ctrl+C`、Supabase も停止するには `mise run stop` を使う。

| mise タスク | 用途 | アプリディレクトリでの npm コマンド |
|---|---|---|
| `mise run setup` | 初回セットアップ | `npm ci && npm run local:setup` |
| `mise run dev` | セットアップ済みの Supabase と Next.js を起動 | `npm run local:start && npm run local:dev` |
| `mise run stop` | データを保持して Supabase を停止 | `npm run local:stop` |
| `mise run check` | 単体テスト → DB セットアップ → 11マスタの権限監査 → 結合テスト → ビルド。失敗時はそこで停止 | 下記参照 |
| `mise run test` | 単体テスト | `npm test` |
| `mise run test:integration` | DB をセットアップして結合テスト | `npm run local:setup && npm run local:test` |
| `mise run db:setup` | 未適用の Migration と不足分の seed を適用 | `npm run local:setup` |
| `mise run doctor` | バージョンとローカルスタックの接続を確認 | `npm run local:doctor` |

### npm scripts を直接実行する場合

Node.js 24.10.0 と [Supabase CLI](https://supabase.com/docs/guides/local-development) 3.6.0 を各自で用意し、アプリディレクトリ `trash-quest/` で上表の npm コマンドを実行する。`check` に相当する手順は次のとおり。

```bash
npm test && npm run local:setup && npm run local:audit && npm run local:test && npm run local:build
```

型チェックのみ実行する場合は、アプリディレクトリで `npx next typegen && npx tsc --noEmit` を使う。

`local:dev` と `local:build` は公開接続情報をローカルCLIから取得するため、手動で `.env.local` を作成する必要はない。ゲームマスタの取得記録、旧スキーマの検証、管理画面の確認手順は [Supabaseの手順](supabase/README.md) を参照。

## CI

Pull Request の作成・更新時と `main` への push 時に GitHub Actions の **CI / Check** が実行される。Ubuntu ランナー上の Docker で毎回新しい Local Supabase を用意し、次の順に確認する。

1. 単体テスト
2. Local Supabase の起動、Migration と seed の適用、テストアカウントの作成
3. 11マスタの権限監査
4. DB・Storage の結合テスト（管理者認可と、プレイヤー初期化の同時実行・ロールバック・再実行を含む）
5. Next.js のビルドと型チェック

失敗したら PR の **Checks** またはリポジトリの **Actions** から **Check** のログを開き、最初に失敗したコマンドを確認する。ローカルでも、依存関係をインストールして Docker を起動したうえで、リポジトリルートから `mise run check` を実行すると同じ順序で確認できる。
