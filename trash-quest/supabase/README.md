# Supabase

このディレクトリにはMigrationと管理者認可の結合テストがある。管理者の追加と剥奪は、信頼された開発者が実施する。

## ローカル環境

起動・停止・セットアップのコマンドは [アプリのREADME](../README.md#ローカル開発) を参照。`config.jsonc` はSupabase CLI v3用で、PostgreSQL 17、公開スキーマ、メール認証、seedの設定を共有する。既に起動中の環境で設定を反映する場合は、作業の切れ目で `npm run local:stop` と `npm run local:start` を実行する。どちらもDBを削除しない。

`npm run local:setup` は現在のローカルDBに対して未適用のMigrationと `seed.sql` を適用する。マスタの不足分を追加し、既存行の値と、旧seedの `local-*` 行を保持する。

### ゲームマスタのseed

2026年12月13日 22:55:43（JST）に共有Supabaseの `public` から、ゲームマスタの列を明示して読み取り専用で取得した。対象11テーブルの取得漏れはない。プレイヤー、認証、管理者のレコードは取得していない。

| テーブル | 件数 |
|---|---:|
| `characters` | 8 |
| `skills` | 9 |
| `character_skills` | 19 |
| `items` | 10 |
| `enemies` | 3 |
| `stages` | 3 |
| `stage_battles` | 9 |
| `achievements` | 10 |
| `gachas` | 2 |
| `gacha_pools` | 14 |
| `event_banners` | 3 |
| 合計 | 90 |

- 戦闘の文字列ID 9件を、元IDを種にした固定UUIDへ変換した。スキル紐付けとガチャ枠のIDは元のUUID値を使い、マスタの外部キーも維持する。共有DBに存在しない `created_at` は対象スキーマの既定値に任せる。
- 画像26参照のうち18参照は、確認した公開StorageのETagと一致するGit管理済みの `/img/...` に置き換えた。残るキャラクターGIF 8件は公開バケットに存在し、公開URLのまま参照する。GIFのバイナリは収録していないため、表示にはネット接続が必要。
- 旧seedは [ブラウザー確認用フィクスチャ](tests/fixtures/admin-smoke.sql) に移した。通常のセットアップはこれを適用しない。レベル1で表示できるテスト用スキルが必要なときは、空の隔離スタックで `db.seed.sql_paths` を `["./tests/fixtures/admin-smoke.sql"]` にして `supabase start` で起動する。そのスタックではゲームマスタを追加する `local:setup` を使わない。

空のローカルDBで `npm run local:setup` を実行し、以下の件数を表と照合する。もう一度セットアップを実行し、件数が変わらず、既存行の編集内容も残ることを確認する。

```bash
supabase db query --read-only --file supabase/tests/seed-counts.sql
```

### 旧スキーマからのMigration検証

別ディレクトリでSupabase CLIを初期化し、空の隔離スタックを用意する。既存のスタックとプロジェクトID・ポートを分け、`db.seed.enabled` を `false` にする。下記はアプリルートから実行し、`$legacy` にそのディレクトリを指定する。CLI v3は `--remote` を指定しない限りローカルスタックを対象にする。

```bash
cp supabase/migrations/000[1-3]_*.sql "$legacy/supabase/migrations/"
supabase start --workdir "$legacy"
supabase db query --workdir "$legacy" --file "$PWD/supabase/tests/fixtures/legacy-before-admin.sql"
cp supabase/migrations/000[4-9]_*.sql "$legacy/supabase/migrations/"
supabase db push --workdir "$legacy"
supabase db query --workdir "$legacy" --file "$PWD/supabase/seed.sql"
supabase db query --workdir "$legacy" --read-only --file "$PWD/supabase/tests/master-permissions.sql"
supabase db query --workdir "$legacy" --read-only --file "$PWD/supabase/tests/seed-counts.sql"
```

フィクスチャは旧ポリシーと列型・制約の差を再現する。既に管理者スキーマやマスタ行がある場合は実行を拒否する。Migration後の権限監査で11行すべて `passed = true` になり、seedの件数が表と一致することを確認する。

## アカウントの発行・権限付与・剥奪

`npm run local:setup` は、専用の管理者・一般ユーザーを初回だけ作成し、同じ資格情報を再利用する。管理者権限は `private.admin_users` に付与する。資格情報は `supabase/.local/test-accounts.json` に保存される。起動コマンドや結合テストはキーやパスワードを表示しない。

別のアカウントを操作するときは、以下の手順を使う。

1. ローカルStudioの **Authentication → Users** で、確認済みメールの管理者用アカウントと一般アカウントを別々に作成する。
2. 管理者用アカウントのAuth UUIDを確認し、信頼された開発者がSQL Editorで `private.admin_users` に登録する。プレイヤーレコードは不要。

```sql
-- 付与
INSERT INTO private.admin_users (user_id) VALUES ('<管理者のAuth UUID>')
ON CONFLICT (user_id) DO NOTHING;

-- 剥奪。付与と同時に実行せず、確認時に個別に実行する。
DELETE FROM private.admin_users WHERE user_id = '<管理者のAuth UUID>';
```

## Data APIとブラウザーの検証

アプリは `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` にローカルSupabaseのURLと公開キーを設定して起動する。認証情報の値をコミットや共有ログに含めない。

アプリルートで `npm run local:doctor` を使うと、Node.jsとSupabase CLIのバージョン、ローカル接続先を秘密情報なしで確認できる。スナップショット作業時の記録は Node.js 24.10.0 と、インストールパス上のSupabase CLI 3.6.0。

```bash
supabase db query --read-only --file supabase/tests/master-permissions.sql
npm run local:test
```

監査は11マスタのGRANTとRLSを確認する。結合テストは実JWTで11マスタの読み取り、非管理者の操作拒否、管理者のCRUD、セッション更新後の書き込み、DB制約と再取得を確認する。専用のテスト管理者の権限を一時的に外して、同じJWTで操作が拒否されることも確認し、最後に権限を戻す。テストで作成したマスタはテスト内で削除する。

手動で発行したアカウントを使う場合は、次の変数で `npm run test:admin-integration` を実行できる。この場合、テストによる権限の剥奪は行わない。

| 環境変数 | 内容 |
|---|---|
| `ADMIN_TEST_SUPABASE_URL` | ローカルSupabaseのHTTP URL |
| `ADMIN_TEST_SUPABASE_KEY` | ローカルのpublishable keyまたはanon key |
| `ADMIN_TEST_EMAIL`・`ADMIN_TEST_PASSWORD` | 管理者テストアカウント |
| `ADMIN_TEST_MEMBER_EMAIL`・`ADMIN_TEST_MEMBER_PASSWORD` | 一般テストアカウント |

ブラウザーの動作は次の順に確認する。

1. 未認証で `/admin` と `/admin/skills` を開くと管理コンテンツが表示されない。`/admin/login` は開ける。一般アカウントの正しい資格情報でも管理画面には入れない。
2. 管理者でログインし、再読み込みとトークン更新後も `/admin/skills` が開ける。スキルの新規作成・編集・削除、重複ID、範囲外の数値、別タブで削除したスキルの更新、参照中のスキルの削除を確認する。
3. ゲームでは編成キャラクターが習得済みのスキルを選ぶ。ゲームマスタのスキルはレベル13以上で解放される。初期レベルで確認する場合は、ブラウザー確認用フィクスチャを適用した隔離DBでゲストを作り直し、`/rpg` の最初のステージで `local-skill` の表示を確認する。
4. 管理画面でそのスキルの名前または消費MPを編集する。同じブラウザーのゲームタブを再読み込みし、ステージに入り直すと変更が反映される。実マスタを編集して確認した場合は元の値に戻す。`trash_quest_guest_user_id` が管理者ログイン・ログアウトの前後で同じことも確認する。
5. 管理者をログアウトし、保護ページへの直アクセスが拒否されることを確認する。テスト管理者で再ログインし、DBから権限を剥奪する。保護ページの再取得と、既に表示していたフォームの送信が拒否されることを確認したら、テスト管理者の権限を戻す。

## 履歴のない既存DBへの適用

以下はチームの承認後に実施する手順。ローカルでの検証が済むまでは共有DBへ適用しない。

1. 対象プロジェクトを照合し、DashboardのData API設定で `public` が公開され、`private` が公開対象に含まれていないことを確認する。スキーマの退避と利用可能な復旧手段を確認する。
2. 読み取りでMigration履歴・マスタのポリシーと実効権限・旧関数の依存先・スキルの外部キーと入力制約を再確認する。`0001`〜`0003` の履歴がない場合は、現在の定義を互換ベースラインとして採用するかチームで判断する。意図的に残す型・既定値・制約の差分を記録する。
3. ベースライン採用が承認された場合のみ、対象を確認したSupabase CLI v3で `supabase migration repair 0001 0002 0003 --status applied --remote` により履歴を整備する。このコマンドは旧SQLを再実行しない。採用が決まっていない場合はここで止める。
4. `supabase db push --remote --dry-run` で対象が `0004`〜`0009` だけであることを確認し、承認済みの作業枠で昇順に適用する。`0006` が既存ポリシーとGRANTを同一トランザクション内で切り替える。調査外のポリシーや権限で停止した場合は原因を調べてから再開する。
5. 新しい管理者アカウントを発行・付与し、公開読み取りと認可を再確認してからアプリを出す。旧 `players.is_admin` は新テーブルにコピーしない。公開サインアップを無効にする運用はDashboardで確認する。

一般公開前に、旧プレイヤーポリシーと `guest-*` の認可を別途見直す。
