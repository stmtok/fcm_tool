# Firebase FCM テスト送信ツールキット (GUI & CLI)

Firebase Cloud Messaging (FCM) のプッシュ通知をテスト・デバッグするための **GUI (Web画面)** と **CLI (コマンドライン)** の統合ツールです。

## セットアップ

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. ビルド

TypeScript をコンパイルします。

```bash
npm run build
```

### 3. 認証情報の設定（必須）

Firebase Admin SDK を使用します。`GOOGLE_APPLICATION_CREDENTIALS` 環境変数にサービスアカウントキー JSON のパスを設定してください。

Firebase Console の「プロジェクトの設定」→「サービスアカウント」から秘密鍵の JSON をダウンロードします。

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json
```

---

## GUI ツール

Web 画面からデバイストークンとペイロードを入力して送信するツールです。

### 起動

```bash
npm run gui
```

ブラウザで `http://localhost:3000` にアクセスします。

`PORT` 環境変数でポート番号を変更できます（デフォルト: 3000）。

### 機能

- **トークン件数カウンター**: テキストエリアの入力に合わせてリアルタイム表示
- **JSON 整形**: 末尾カンマ（Trailing Comma）を自動除去して整形
- **失敗トークン表示**: 送信後に失敗したトークンを画面内に一覧表示（コピーボタン付き）
- **設定の保存・読み込み・削除**: トークン＋ペイロードのセットを `saved/` フォルダに保存して再利用

### API エンドポイント

| メソッド | パス | 説明 |
|---|---|---|
| `POST` | `/send` | FCM 送信 |
| `GET` | `/saved` | 保存済み設定一覧 |
| `GET` | `/saved/:name` | 保存済み設定読み込み |
| `POST` | `/saved` | 設定保存 |
| `DELETE` | `/saved/:name` | 設定削除 |

---

## CLI ツール

コマンドラインからデバイストークンとペイロードを指定して送信するツールです。

### 使用方法

```bash
npm run cli -- [オプション]
```

または、ビルド後に直接実行:

```bash
node dist/cli/index.js [オプション]
```

### オプション一覧

| オプション | 短縮形 | 説明 |
|---|---|---|
| `--tokens <file>` | `-t` | 改行区切りのトークンファイルパス |
| `--tokens-str <tokens>` | | カンマ区切りのトークン文字列 |
| `--payload <file>` | `-p` | JSON ペイロードファイルパス |
| `--payload-str <json>` | | JSON ペイロード文字列 |
| `--saved <name>` | `-s` | 保存済み設定名（`saved/<name>.json` を読み込む） |
| `--dry-run` | | 実際の送信を行わないドライランモード |
| `--output <file>` | `-o` | 失敗トークンを書き出す JSON ファイルパス |

### 実行例

**ファイルから読み込む:**

```bash
node dist/cli/index.js -t tokens.txt -p payload.json
```

**文字列で直接指定:**

```bash
node dist/cli/index.js \
  --tokens-str "TOKEN_A,TOKEN_B" \
  --payload-str '{"notification": {"title": "Test", "body": "Message"}}'
```

**保存済み設定から送信:**

```bash
node dist/cli/index.js --saved dev
```

**ドライランで確認:**

```bash
node dist/cli/index.js --saved dev --dry-run
```

**失敗トークンをファイルに保存:**

```bash
node dist/cli/index.js -t tokens.txt -p payload.json -o failed.json
```

### ペイロードの構造

FCM HTTP v1 API の `message` オブジェクト（`tokens` フィールドを除く）を JSON で指定します。

```json
{
  "notification": {
    "title": "通知タイトル",
    "body": "通知本文"
  },
  "data": {
    "key1": "value1"
  }
}
```

`android`, `apns`, `webpush` などのプラットフォーム固有フィールドも指定できます。

---

## 保存済み設定の移行

旧バージョン（`saved_data/`）のデータを移行するには:

```bash
cp saved_data/*.json saved/
```

---

## エラー処理

送信失敗トークン（例: `messaging/unregistered`）は無効化されている可能性が高いため、データベースから削除することを推奨します。

- **GUI**: 送信後に画面内の「失敗したトークン一覧」に表示されます
- **CLI**: 標準出力に表示され、`-o` オプションで JSON ファイルに書き出せます

500 件を超えるトークンは自動的にチャンクに分割して順次送信されます。
