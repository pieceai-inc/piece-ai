import type { NextConfig } from "next";

/* =============================================
   サイトのページ本体は public/_site/*.html（デザイン納品物を
   scripts/import-design.mjs で取り込んだもの）。
   きれいな URL → HTML ファイルの対応をここで持つ。
   ページを増やすときは import-design.mjs の PAGES にも追加すること。
   ============================================= */
const PAGES = ["members", "company", "security", "privacy", "coming-soon"];

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/_site/index.html" },
        ...PAGES.map((p) => ({ source: `/${p}`, destination: `/_site/${p}.html` })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // 旧デザインのページ（新デザインでは 1 ページにまとまり、言語は JP/EN ボタンで切り替え）
      { source: "/en", destination: "/", permanent: true },
      { source: "/recruit", destination: "/#people", permanent: true },
      { source: "/en/recruit", destination: "/#people", permanent: true },
      // 取り込み元のファイルを直接開かれたとき
      { source: "/_site/index.html", destination: "/", permanent: true },
      { source: `/_site/:page(${PAGES.join("|")}).html`, destination: "/:page", permanent: true },
    ];
  },
};

export default nextConfig;
