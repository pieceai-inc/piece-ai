#!/usr/bin/env node
/* =============================================
   デザイン納品物（静的 HTML 一式）をサイトに取り込むスクリプト

   使い方:
     npm run import-design -- <納品フォルダ>/design   （index.html・library・assets があるフォルダ）

   やること:
     1. <design>/library と <design>/assets を public/ にコピー（前回の分は消して入れ替え）
     2. <design>/*.html を public/_site/ に書き出す。その際に
        - HTML コメント（制作メモ）を削除
        - ページ間リンク（members.html など）をきれいな URL（/members）に
        - library/・assets/ の相対パスを絶対パス（/library/・/assets/）に
        - noindex を外し、SEO 用の meta・OGP・JSON-LD を追加
        - GA4（Consent Mode）と Cookie 同意バナーを追加
   URL とファイルの対応は next.config.ts の rewrites を参照。
   新しいデザインが届いたら、このスクリプトを再実行するだけで差し替えられる。
   ※ public/_site・library・assets は実行のたびに上書きされる。直接手で直した所は、
     次の納品物にも反映されているか確認してから実行すること。
   ============================================= */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const SITE_URL = 'https://loveandpiece.ai'
const GA_ID = 'G-JCD5VZEFCM'
const OG_IMAGE = '/ogp.png'

/* ページごとの設定（ファイル名 → URL・タイトル・説明） */
const PAGES = {
  index: {
    path: '/',
    title: 'Piece.ai | AIは、最高のpieceかもしれない。',
    description:
      'Piece.aiは、資本主義が苦手とする領域をAIで補完し、社会をLOVE & PEACEへ軌道修正する会社です。経営層向けのAI変革コンサルティング、企業向けのAI Agent Platform、すべての人のためのPersonal AI Agentを提供します。',
    jsonLd: true,
  },
  members: {
    path: '/members',
    title: 'Members | Piece.ai',
    description: 'Piece.aiのメンバー紹介。「東洋的な協力に基づく、良い世界を作る」という思想に共感した仲間たち。',
  },
  company: {
    path: '/company',
    title: 'Company | Piece.ai',
    description: 'Piece.ai株式会社の会社概要。代表取締役CEO 青木佑介。2026年6月設立。',
  },
  security: {
    path: '/security',
    title: 'Security | Piece.ai',
    description: 'Piece.aiのセキュリティへの取り組み。',
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy | Piece.ai',
    description: 'Piece.aiのプライバシーポリシー。',
  },
  'coming-soon': { path: '/coming-soon', noindex: true },
}

const JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Piece.ai株式会社',
    alternateName: 'Piece.ai, Inc.',
    url: SITE_URL,
    description: '資本主義が苦手とする領域をAIで補完し、社会をLOVE & PEACEへ軌道修正する。',
    foundingDate: '2026-06-08',
    founder: { '@type': 'Person', name: '青木 佑介' },
    address: {
      '@type': 'PostalAddress',
      streetAddress: '有明1-4-43',
      addressLocality: '江東区',
      addressRegion: '東京都',
      addressCountry: 'JP',
    },
    sameAs: ['https://www.linkedin.com/company/piece-ai'],
    contactPoint: {
      '@type': 'ContactPoint',
      url: `${SITE_URL}/#contact`,
      contactType: 'customer service',
      availableLanguage: ['Japanese', 'English'],
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Piece.ai',
    url: SITE_URL,
    publisher: { '@type': 'Organization', name: 'Piece.ai株式会社' },
  },
]

/* メンバー写真（デザインでは仮の絹の画像 .mbr-silk。撮影済みの人だけ写真に差し替える）
   写真は public/images/members/ に置く（取り込みで上書きされない場所）。
   枠は横長 8:5 なので、pos（object-position）で顔が入る位置に合わせる */
const MEMBER_PHOTOS = {
  'YUSUKE AOKI': { src: '/images/members/aoki.webp', alt: '青木 佑介', pos: '50% 8%' },
  'TAKAHIRO KONO': { src: '/images/members/kono.webp', alt: 'Takahiro Kono', pos: '50% 18%' },
  'NORIAKI KISHIDA': { src: '/images/members/kishida.webp', alt: 'Noriaki Kishida', pos: '50% 30%' },
}

/* ---------- 入出力 ---------- */
const root = resolve(import.meta.dirname, '..')
const src = process.argv[2] && resolve(process.argv[2])
if (!src || !existsSync(join(src, 'index.html'))) {
  console.error('使い方: node scripts/import-design.mjs <index.html があるデザインのフォルダ>')
  process.exit(1)
}
const pub = join(root, 'public')
const out = join(pub, '_site')

const skipJunk = (p) => basename(p) !== '.DS_Store'
for (const dir of ['library', 'assets']) {
  rmSync(join(pub, dir), { recursive: true, force: true })
  cpSync(join(src, dir), join(pub, dir), { recursive: true, filter: skipJunk })
}
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

/* ---------- HTML の変換 ---------- */
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function headBlock(cfg) {
  if (cfg.noindex) return '<meta name="robots" content="noindex">\n'
  const url = SITE_URL + cfg.path
  let h = `<meta name="description" content="${esc(cfg.description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Piece.ai">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(cfg.title)}">
<meta property="og:description" content="${esc(cfg.description)}">
<meta property="og:image" content="${SITE_URL}${OG_IMAGE}">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
`
  if (cfg.jsonLd) {
    for (const d of JSON_LD) h += `<script type="application/ld+json">${JSON.stringify(d)}</script>\n`
  }
  return h
}

const analyticsHead = `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{analytics_storage:'denied'});gtag('js',new Date());gtag('config','${GA_ID}');</script>
<link rel="stylesheet" href="/site/site.css">
`
const analyticsBody = '<script src="/site/consent.js" defer></script>\n'

function transform(html, name, cfg) {
  html = html.replace(/<!--[\s\S]*?-->\n?/g, '')

  // ページ間リンク: index.html#x → /#x、members.html → /members
  html = html.replace(/href="([\w-]+)\.html(#[^"]*)?"/g, (_, page, hash = '') => {
    if (!(page in PAGES)) throw new Error(`${name}.html: 未知のページへのリンク ${page}.html`)
    return `href="${PAGES[page].path}${hash}"`
  })

  // library/・assets/ の相対パスを絶対パスに（属性・srcset・data-* の JSON・url() を含む）
  html = html.replace(/(["'\s,(])((?:library|assets)\/)/g, '$1/$2')

  // メンバー写真: 名前の直前のカード画像（.mbr-silk）を img に
  for (const [person, ph] of Object.entries(MEMBER_PHOTOS)) {
    const re = new RegExp(
      `<span class="mbr-silk mbr-silk--\\w+" aria-hidden="true"></span>(</div></figure>\\s*<p class="mbr-card__role">[^<]*</p>\\s*<h3 class="mbr-card__name">${person}</h3>)`,
      'g',
    )
    html = html.replace(
      re,
      `<img src="${ph.src}" alt="${esc(ph.alt)}" loading="lazy" decoding="async" style="object-position:${ph.pos}">$1`,
    )
  }

  html = html.replace(/<meta name="robots" content="noindex, nofollow">\n?/, '')
  if (cfg.title) html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(cfg.title)}</title>`)
  html = html.replace(/(<\/title>\n?)/, `$1${headBlock(cfg)}`)
  html = html.replace('</head>', `${analyticsHead}</head>`)
  html = html.replace('</body>', `${analyticsBody}</body>`)

  // 取りこぼしの確認
  const leftovers = html.match(/(?:href|src)="(?!\/|#|https?:|mailto:|data:)[^"]*"/g)
  if (leftovers) throw new Error(`${name}.html: 相対パスが残っています: ${[...new Set(leftovers)].join(', ')}`)
  return html
}

const htmlFiles = readdirSync(src).filter((f) => f.endsWith('.html'))
for (const file of htmlFiles) {
  const name = file.replace(/\.html$/, '')
  const cfg = PAGES[name]
  if (!cfg) throw new Error(`${file}: PAGES に設定がありません（scripts/import-design.mjs と next.config.ts に追加してください）`)
  writeFileSync(join(out, file), transform(readFileSync(join(src, file), 'utf8'), name, cfg))
  console.log(`  ${cfg.path.padEnd(14)} ← ${file}`)
}
const missing = Object.keys(PAGES).filter((p) => !htmlFiles.includes(`${p}.html`))
if (missing.length) console.warn(`警告: デザインに無いページ: ${missing.join(', ')}`)
console.log(`取り込み完了: ${src}`)
