# Supabase

このディレクトリにはMigrationと管理者認可の結合テストがある。管理者の追加と剥奪は、信頼された開発者が実施する。

## ローカル環境

起動・停止・セットアップのコマンドは [アプリのREADME](../README.md#ローカル開発) を参照。`config.jsonc` はSupabase CLI v3用で、PostgreSQL 17、公開スキーマ、メール認証、seedの設定を共有する。既に起動中の環境で設定を反映する場合は、作業の切れ目で `npm run local:stop` と `npm run local:start` を実行する。どちらもDBを削除しない。

`npm run local:setup` は現在のローカルDBに対して未適用のMigrationと `seed.sql` を適用する。初期マスタは `local-` で始まるIDを使い、既存の値は上書きしない。空の環境ではスターターキャラクター、スキル、最初のステージ、回復薬、召喚と実績を確認できる。

### 旧スキーマからのMigration検証

以下は別のローカルプロジェクトで行う。通常の開発用DBに旧権限を追加しない。別ディレクトリでSupabase CLIを初期化し、既に起動中の環境とはポートを分ける。`0001`〜`0003` だけを適用した状態で下記の旧権限と列の差分を再現する。その後、残りのMigrationと `seed.sql` をコピーして、検証用ディレクトリで `supabase db push` と `supabase db query --file supabase/seed.sql` を実行する。CLI v3では `--remote` を指定しなければローカルスタックが対象になる。

```sql
-- 既存環境の再現用。隔離したローカルDBだけで実行する。
DO $$
DECLARE
  table_name text;
BEGIN
  FOR table_name IN
    SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL USING (true) WITH CHECK (true)',
      'allow_all_' || table_name, table_name
    );
    EXECUTE format('GRANT ALL ON TABLE public.%I TO anon, authenticated', table_name);
  END LOOP;
END;
$$;

ALTER TABLE public.skills
  ALTER COLUMN mp_cost DROP DEFAULT,
  ALTER COLUMN power DROP DEFAULT,
  DROP COLUMN created_at;
```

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

通常はアプリルートで `npm run local:test` を実行する。ローカルの実JWTで11マスタの読み取り、非管理者の書き込み、管理者のCRUD、DB制約と再取得を確認する。専用のテスト管理者の権限を一時的に外して、同じJWTで操作が拒否されることも確認し、最後に権限を戻す。テストで作成したマスタはテスト内で削除する。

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
3. seedだけを適用したローカルDBでは、新しいブラウザープロファイルで `/home` からゲストを初期化する。`/rpg` の最初のステージで `local-skill` の表示を確認する。既存のゲストを使う場合は、編成キャラクターに紐付いた習得済みのスキルを選ぶ。
4. 管理画面でそのスキルの名前または消費MPを編集する。同じブラウザーのゲームタブを再読み込みし、ステージに入り直すと変更が反映される。`trash_quest_guest_user_id` が管理者ログイン・ログアウトの前後で同じことも確認する。
5. 管理者をログアウトし、保護ページへの直アクセスが拒否されることを確認する。テスト管理者で再ログインし、DBから権限を剥奪する。保護ページの再取得と、既に表示していたフォームの送信が拒否されることを確認したら、テスト管理者の権限を戻す。

## 履歴のない既存DBへの適用

以下はチームの承認後に実施する手順。ローカルでの検証が済むまでは共有DBへ適用しない。

1. 対象プロジェクトを照合し、DashboardのData API設定で `public` が公開され、`private` が公開対象に含まれていないことを確認する。スキーマの退避と利用可能な復旧手段を確認する。
2. 読み取りでMigration履歴・マスタのポリシーと実効権限・旧関数の依存先・スキルの外部キーと入力制約を再確認する。`0001`〜`0003` の履歴がない場合は、現在の定義を互換ベースラインとして採用するかチームで判断する。意図的に残す型・既定値・制約の差分を記録する。
3. ベースライン採用が承認された場合のみ、対象を確認したSupabase CLI v3で `supabase migration repair 0001 0002 0003 --status applied --remote` により履歴を整備する。このコマンドは旧SQLを再実行しない。採用が決まっていない場合はここで止める。
4. `supabase db push --remote --dry-run` で対象が `0004`〜`0009` だけであることを確認し、承認済みの作業枠で昇順に適用する。`0006` が既存ポリシーとGRANTを同一トランザクション内で切り替える。調査外のポリシーや権限で停止した場合は原因を調べてから再開する。
5. 新しい管理者アカウントを発行・付与し、公開読み取りと認可を再確認してからアプリを出す。旧 `players.is_admin` は新テーブルにコピーしない。公開サインアップを無効にする運用はDashboardで確認する。

一般公開前に、旧プレイヤーポリシーと `guest-*` の認可を別途見直す。
