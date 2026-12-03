# Piece.ai コーポレートサイト

https://loveandpiece.ai のソースです。Next.js（App Router）で動いています。

ページの中身は、デザイン納品物の静的 HTML をそのまま配信しています。Next.js が担当するのは、URL の振り分けと 404 ページだけです。

## 開発

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # 本番ビルド
npm run start    # ビルド結果をローカルで起動
```

## ページと URL

| URL | ファイル |
| --- | --- |
| `/` | `public/_site/index.html` |
| `/members` | `public/_site/members.html` |
| `/company` | `public/_site/company.html` |
| `/security` | `public/_site/security.html` |
| `/privacy` | `public/_site/privacy.html` |
| `/coming-soon` | `public/_site/coming-soon.html`（検索除外） |

URL とファイルの対応は `next.config.ts` の `rewrites` で設定しています。旧サイトの `/en`・`/recruit`・`/en/recruit` は、`redirects` でトップへ転送しています。

日本語と英語は別ページに分けていません。同じページの中で、ヘッダーの JP / EN ボタンで切り替えます。

## ディレクトリ

```
app/
  layout.tsx, not-found.tsx   404 ページだけ（ページ本体は public/_site）
public/
  _site/          各ページの HTML（取り込みスクリプトが生成）
  library/        デザインの CSS・JS・フォント（納品物のまま）
  assets/         デザインの画像・動画・3D モデル（納品物のまま）
  images/members/ メンバー写真
  site/           サイト独自の追加分（Cookie 同意バナー、404 用の CSS）
  robots.txt, sitemap.xml, llms.txt
scripts/
  import-design.mjs   デザイン納品物の取り込み
issues/               開発タスクのメモ
```

## デザインの差し替え

新しいデザインが届いたら、`index.html`・`library/`・`assets/` が入っているフォルダを指定して取り込みます。

```bash
npm run import-design -- ~/Downloads/pci-design_YYYYMMDD/design
```

取り込みスクリプトは次のことを行います。

- `library/` と `assets/` を `public/` にコピーする（前回の分は消して入れ替え）
- 各 HTML を `public/_site/` に書き出す。その際に次の処理をする
  - 制作メモの HTML コメントを削除する
  - リンクを `/members` のような URL に、画像などのパスを絶対パスに直す
  - noindex を外し、description・OGP・構造化データ（JSON-LD）を追加する
  - GA4 と Cookie 同意バナーを読み込む
  - メンバー写真を差し込む

注意点は 2 つです。

- 取り込むと `public/_site/`・`public/library/`・`public/assets/` は上書きされます。これらのファイルを手で直した場合は、同じ修正が新しい納品物にも入っているか確かめてから取り込んでください。
- ページを増やすときは、`scripts/import-design.mjs` の `PAGES` と `next.config.ts` の `PAGES` の両方に追加します。

### タイトル・説明文を変える

`scripts/import-design.mjs` の `PAGES`（ページごとのタイトルと説明文）と `JSON_LD` を編集し、取り込みを実行し直します。

### メンバー写真を追加・変更する

1. 写真を `public/images/members/` に置きます。webp で幅 1200px 程度にします（例: `cwebp -q 82 -resize 1200 0 in.jpg -o name.webp`）。
2. `scripts/import-design.mjs` の `MEMBER_PHOTOS` に「カードの名前表記 → 写真」を追加します。
   - 写真枠は横長（8:5）です。`pos`（CSS の object-position）で、顔が枠に収まる位置に合わせます。
3. 取り込みを実行し直します。

写真が登録されていないメンバーは、デザインの仮画像（絹の模様）のまま表示されます。

## アクセス解析

- GA4（`G-JCD5VZEFCM`）は Consent Mode v2 を使っており、既定では計測しません。
- `public/site/consent.js` が Cookie 同意バナーを出します。同意された場合だけ、GA4 の計測と Microsoft Clarity を有効にします。
- 同意の選択は Cookie `piece_ai_cookie_consent` に 180 日間保存されます。

## お問い合わせ・ニュース

- お問い合わせは Google フォームへのリンクです（`#contact` セクション）。
- ニュースはデザインの HTML に直接書かれています。CMS は使っていません。

## 刷新前のサイト

2026 年 12 月のデザイン刷新より前のコードは、ブランチ `archive/pre-design-refresh` に残しています。Tailwind で組んだ React 版で、microCMS とお問い合わせ API を使っていました。
