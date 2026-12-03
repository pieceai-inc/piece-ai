/* =============================================
   ルートレイアウト
   サイトのページ本体は public/_site/*.html（デザイン納品物を
   scripts/import-design.mjs で取り込んだもの）で、next.config.ts の
   rewrites で配信している。ここは 404 ページ用の最小限のレイアウト。
   ============================================= */
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Not found | Piece.ai',
  metadataBase: new URL('https://loveandpiece.ai'),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <link rel="stylesheet" href="/library/styles/fonts/pci-sans.css" />
        <link rel="stylesheet" href="/library/base.css" />
        <link rel="stylesheet" href="/library/styles/pci-design.css" />
        <link rel="stylesheet" href="/site/site.css" />
      </head>
      <body style={{ margin: 0, background: 'var(--cds-bg)', color: 'var(--cds-text)' }}>{children}</body>
    </html>
  )
}
