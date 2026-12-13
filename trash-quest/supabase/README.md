# Supabase

このディレクトリにはMigrationと管理者認可の結合テストがある。管理者の追加と剥奪は、信頼された開発者が実施する。

## 隔離環境でのMigration検証

元のアプリから `.env.local` をコピーせず、検証用のアプリコピーとローカルSupabaseを用意する。Supabase CLIは新規ディレクトリで初期化し、共有プロジェクトにリンクしない。`supabase/config.toml` の `[db]` で PostgreSQL 17、`[api]` で `public` を公開対象に指定する。`private` は公開対象から外し、`[auth]` の `enable_signup` を `false` にしてメール認証を使う。

1. **新規環境**では `0001`〜`0009` をローカルプロジェクトの `supabase/migrations/` にコピーし、`supabase start --workdir <ローカルプロジェクト>` で適用する。
2. **既存環境の再現**では別のローカルプロジェクトを `0001`〜`0003` だけで起動する。ローカルStudioのSQL Editorで下記の旧権限とスキルの列差分を再現する。その後、`0004`〜`0009` をコピーして `supabase migration up --local --workdir <ローカルプロジェクト>` を実行する。
3. 両環境で、次節のアカウント発行・Data API・ブラウザー検証を行う。複数のローカルプロジェクトを同時に起動する場合は各ポートを分ける。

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

1. ローカルStudioの **Authentication → Users** で、確認済みメールの管理者用アカウントと一般アカウントを別々に作成する。
2. 管理者用アカウントのAuth UUIDを確認し、信頼された開発者がSQL Editorで `private.admin_users` に登録する。プレイヤーレコードは不要。
3. 動作確認後、権限を剥奪してログイン中の管理画面を再読み込みし、既に開いている画面からの変更も拒否されることを確認する。

```sql
-- 付与
INSERT INTO private.admin_users (user_id) VALUES ('<管理者のAuth UUID>')
ON CONFLICT (user_id) DO NOTHING;

-- 剥奪。付与と同時に実行せず、確認時に個別に実行する。
DELETE FROM private.admin_users WHERE user_id = '<管理者のAuth UUID>';
```

## Data APIとブラウザーの検証

アプリは `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` にローカルSupabaseのURLと公開キーを設定して起動する。認証情報の値をコミットや共有ログに含めない。

Data APIの結合テストは、次の環境変数をローカルテスト用に設定してアプリルートで `npm run test:admin-integration` を実行する。管理者用のSecret Keyやservice roleは不要。

| 環境変数 | 内容 |
|---|---|
| `ADMIN_TEST_SUPABASE_URL` | ローカルSupabaseのHTTP URL |
| `ADMIN_TEST_SUPABASE_KEY` | ローカルのpublishable keyまたはanon key |
| `ADMIN_TEST_EMAIL`・`ADMIN_TEST_PASSWORD` | 管理者テストアカウント |
| `ADMIN_TEST_MEMBER_EMAIL`・`ADMIN_TEST_MEMBER_PASSWORD` | 一般テストアカウント |

結合テストは実際のメール認証を使い、11マスタの読み取り、非管理者の書き込み・自己付与の拒否、管理者のCRUD、DB制約、再取得後の変更を確認する。テストが作成した行はテスト内で削除する。

ブラウザーの動作は次の順に確認する。

1. 未認証で `/admin` と `/admin/skills` を開くと管理コンテンツが表示されない。`/admin/login` は開ける。一般アカウントの正しい資格情報でも管理画面には入れない。
2. 管理者でログインし、再読み込みとトークン更新後も `/admin/skills` が開ける。スキルの新規作成・編集・削除、重複ID、範囲外の数値、別タブで削除したスキルの更新、参照中のスキルの削除を確認する。
3. マスタが空のローカルDBでは、下記の検証用マスタをSQL Editorで登録し、新しいブラウザープロファイルで `/home` からゲストを初期化する。`/rpg` の最初のステージでキャラクターのスキル表示を確認する。
4. 管理画面で `admin-check-skill` の名前または消費MPを編集する。同じブラウザーのゲームタブを再読み込みし、ステージに入り直すと変更が反映される。`trash_quest_guest_user_id` が管理者ログイン・ログアウトの前後で同じことも確認する。
5. 管理者をログアウトし、保護ページへの直アクセスが拒否されることを確認する。再ログイン後にDBから権限を剥奪し、保護ページの再取得と、既に表示していたフォームの送信が拒否されることを確認する。

```sql
-- 空のローカルDBでゲーム反映を確認するためのマスタ。
INSERT INTO public.characters
  (character_id, name, image_url, base_max_hp, base_max_mp, base_attack, base_defense)
VALUES ('admin-check-hero', '検証用キャラクター', '/img/hero.png', 100, 30, 18, 10);

INSERT INTO public.skills (skill_id, name, mp_cost, power, unlock_level)
VALUES ('admin-check-skill', '検証スキル', 5, 10, 1);

INSERT INTO public.character_skills (character_id, skill_id)
VALUES ('admin-check-hero', 'admin-check-skill');

INSERT INTO public.enemies (enemy_id, name, image_url, base_max_hp, base_attack, base_defense)
VALUES ('admin-check-enemy', '検証用の敵', '/img/enemy/slime.png', 50, 10, 5);

INSERT INTO public.stages (stage_id, chapter, stage_number, name)
VALUES ('admin-check-stage', 1, 1, '検証ステージ');

INSERT INTO public.stage_battles (stage_id, battle_order, enemy_id, enemy_level)
VALUES ('admin-check-stage', 1, 'admin-check-enemy', 1);
```

アプリルートで `npm test`、`npx tsc --noEmit`、`npm run lint`、`npm run build` も実行する。

## 履歴のない既存DBへの適用

以下はチームの承認後に実施する手順。ローカルでの検証が済むまでは共有DBへ適用しない。

1. 対象プロジェクトを照合し、DashboardのData API設定で `public` が公開され、`private` が公開対象に含まれていないことを確認する。スキーマの退避と利用可能な復旧手段を確認する。
2. 読み取りでMigration履歴・マスタのポリシーと実効権限・旧関数の依存先・スキルの外部キーと入力制約を再確認する。`0001`〜`0003` の履歴がない場合は、現在の定義を互換ベースラインとして採用するかチームで判断する。意図的に残す型・既定値・制約の差分を記録する。
3. ベースライン採用が承認された場合のみ、対象を確認したCLIで `supabase migration repair 0001 0002 0003 --status applied --linked` により履歴を整備する。このコマンドは旧SQLの再実行を行わない。採用が決まっていない場合はここで止める。
4. `supabase db push --dry-run` で対象が `0004`〜`0009` だけであることを確認し、承認済みの作業枠で昇順に適用する。`0006` が既存ポリシーとGRANTを同一トランザクション内で切り替える。調査外のポリシーや権限で停止した場合は原因を調べてから再開する。
5. 新しい管理者アカウントを発行・付与し、公開読み取りと認可を再確認してからアプリを出す。旧 `players.is_admin` は新テーブルにコピーしない。公開サインアップを無効にする運用はDashboardで確認する。

一般公開前に、旧プレイヤーポリシーと `guest-*` の認可を別途見直す。
