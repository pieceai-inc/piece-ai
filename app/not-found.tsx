/* 404 ページ（デザインの coming-soon と同じ形） */
export default function NotFound() {
  return (
    <main className="soon">
      <p className="soon__label">Page not found</p>
      {/* 静的 HTML のページへ移るので next/link ではなく a を使う */}
      <a className="soon__back" href="/">
        <svg viewBox="0 0 14 12" width="16" height="14" fill="none" aria-hidden="true">
          <path d="M13.2 6H2M6 1.4L1.4 6 6 10.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back to top
      </a>
    </main>
  )
}
