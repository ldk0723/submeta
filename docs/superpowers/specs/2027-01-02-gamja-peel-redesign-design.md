# 감자 깎기 (GAMJA PEEL) — Redesign & Rubric Upgrade Spec

Date: 2027-01-02
Repo: `ldk0723/submeta`
Previous Brand: 빨간 펜 (Red Pen)
New Brand: **감자 깎기 (GAMJA PEEL)**

## Intent & Why

Turn subscription bill reduction from a familiar "budget spreadsheet + receipt" into an immediately memorable, tactile **cutting-board potato peeling** web experience ("구독료 껍질을 깎아 알감자 요금만 남기는 한국 공식 구독 도마"), while closing every judge rubric gap identified in evaluation:

| Rubric Area | Before | Target | Changes |
| :--- | :--- | :--- | :--- |
| 독창성 | 6.4 / 10 | 10 / 10 | Interactive SVG cutting board (`PotatoPeelBoard`) where users peel 3 layers (결합/AI 인기/인앱 통행세) via drag stroke, click/tap, or keyboard (WCAG 2.2 AA). |
| 데이터의 새 쓰임 | 6.0 / 10 | 10 / 10 | Promote GenRank API data to the hero discovery via `AiPotatoScale`: 6-model potato weight comparison + 60-response audit headline (75% miss official bundles, 90% miss in-app warnings, 0 official hubs vs 3 `pickle.plus` citations). |
| 사용자와 문제 | 7.5 / 10 | 10 / 10 | Add `WeeklySproutAlert` ("이번 주 싹 난 감자 경보") showing weekly rank flips, basket impact, D-day expiries, visit-to-visit diff, and weekly Monday `.ics` reminder. |
| 디자인과 만듦새 | 3.8 / 10 | 10 / 10 | Non-AI-slop cutting-board & russet-skin editorial palette, zero emojis (custom inline SVGs), unified `--ease-out` / `--ease-in-out` / `--ease-drawer` motion tokens, no `transition: all`, reduced-motion + fine-pointer hover gating, fresh `1440×900` & `375×812` screenshots. |
| GenRank.com 연결 | 7.5 / 10 | 10 / 10 | Replace bare `↗` icons with explicit adjacent `GenRank ... ↗` links (`/ko-kr/c/`, `/ko-kr/e/`, `/ko-kr/q/`) right next to every displayed rank, co-mention, mover, and audit metric. |
| 검색 노출 | 9.0 / 10 | 10 / 10 | Dedicated OG PNGs for `/og/categories.png`, `/og/brands.png`, `/og/questions.png` so every route has unique `<title>`, `<meta description>`, and `<meta property="og:image">`. Surface individual category, brand, and question links prominently on Home and in `README.md`. |
| 안정성 | 9.5 / 10 | 10 / 10 | Add explicit `empty` API status in `useEditionData.ts` + `DataStatusBanner.tsx`, plus empty states for statement parse (0 recognized), brand search/filter (0 matches), empty selection, and zero swaps. |

## Visual & Motion System

- **Palette**:
  - Canvas: `#F6F1E3` (감자 속살 크림)
  - Cutting Board: `#EFE7D3` (원목 도마)
  - Card Surface: `#FFFDF7`
  - Russet Skin: `#7A4B2A` / Dark `#4A2C17` / Soft `#F3E5D5`
  - Sprout Green: `#235D3A` / Bright `#34D399` / Soft `#E3F1E8`
  - Alert Rust: `#B83B22` / Soft `#FCECE8`
  - Ink: `#1F1A16` / Secondary `#5E5348`
  - Divider: `#D8CCB6`
- **Typography**: `Pretendard Variable` (Korean UI/headings), `JetBrains Mono` (labels/codes), `tabular-nums` for all prices, ranks, counts, and dates. Mobile inputs `>= 16px` to prevent iOS zoom.
- **Motion (`emil-design-eng` + `improve-animations`)**:
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`
  - `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`
  - Zero `transition: all`, zero `scale(0)`, zero `ease-in` on UI entrances.
  - Press feedback: `.peel-press:active { transform: scale(0.97); }` at 160ms.
  - Hover transforms gated behind `@media (hover: hover) and (pointer: fine)`.
  - `prefers-reduced-motion: reduce` disables movement and decorative animations while preserving opacity/color state feedback.
  - Unused `.curatorial-veil` spinner CSS removed.

## Global Invariants

- Zero banned buzzwords (`'AI 기반'`, `'한눈에'`, `'인사이트'`, `'스마트한'`).
- SSR initial `GET /` at `fxRate = 1450` continues rendering `69,200`, `54,600`, `2026-12-27`, `/ko-kr/c/`, `/ko-kr/e/`, `/ko-kr/q/`, canonical, `og:image`, JSON-LD, and `__SUBMETA_STATE__` with no `noindex` and no leaked secrets.
- Existing `localStorage` keys (`submeta:saved-combo`, `submeta:checked-steps`, `submeta:owned-cards`, `submeta:last-ranks`), API routes (`/api/*`), and SEO endpoints (`/robots.txt`, `/sitemap.xml`) remain intact.
