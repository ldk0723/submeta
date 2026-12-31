# SubMeta v5.0 Red-Pen Receipt & Rotation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild SubMeta's home experience around instant card-statement red-pen receipt correction, 3-month GenRank-linked subscription rotation with multi-event `.ics`, asymmetric cross-data economic discoveries, bespoke `375×812` mobile UX, and a compact judge-friendly `README.md` (≤ 4.5 KB) with real desktop/mobile screenshots.

**Architecture:** All new engines (`statementParser.ts`, `redPenDiagnosis.ts`, `rotation.ts`, plus extensions to `ics.ts` and `aiTax.ts`) are pure, deterministic, network-free modules shared between Express SSR (`src/entry-server.tsx`) and React hydration (`src/entry-client.tsx`). `useEditionData.ts` isolates data-fetching, 800ms slow detection, error/fallback alerts, and retry logic out of `src/App.tsx`, while existing 69 SSR routes, SWR caches, dynamic OG PNG routes, and test contracts remain intact.

**Tech Stack:** TypeScript 5.7, React 19, Express 5, Vite 6, Tailwind CSS v4, `@resvg/resvg-js`, Vitest 3.

**Spec:** `docs/superpowers/specs/2026-12-31-submeta-v5-redpen-rotation-design.md` (`e1aad60`)

## Global Constraints

- No new runtime npm dependencies (`package.json` and `bun.lock` remain untouched).
- Zero banned words in UI/SEO/OG: `'AI 기반'`, `'한눈에'`, `'인사이트'`, `'스마트한'`, `'React'`, `'Vite'`, `'Express'`, `'Tailwind'`, `'Cloud Run'`, `'GitHub Raw'`, `'SSR'`.
- Zero banned classes or emojis in UI: no `'gogung-glass-card'`, `'backdrop-blur'`, `'gallery-hover-overlay'`, no emojis (`/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{2712}\u{2714}-\u{27BF}]/u`).
- No 6-model comparison tabs or audit-report framing on `/` (keep all 69 SSR URLs and detail routes intact).
- Hydration safety: never call `Date.now()`, `window`, or `localStorage` during SSR or initial render.
- Secret isolation: `GENRANK_API_KEY` read ONLY in `server/genrank.ts` (and `scripts/refresh-snapshot.mjs`).
- Preserve existing test contracts untouched: `tests/export.test.ts` exact `toEqual`, `tests/review-fixes.test.ts` SVG spacing & `App.tsx` checks, `tests/ssr-seo.test.ts` home figures/GenRank links/no `noindex`, and all other existing tests.

## Review Focus

1. `parseBillingStatement`: comma inside Korean price (`넷플릭스 13,500원, 티빙 13,500원`) must NOT split `13,500`; `Apple Music` / `애플뮤직` alone must NOT falsely trigger `isIosInApp`; `$20` converts via `calcDynamicKrw(20, fxRate)`.
2. `parseShareQuery` / `serializeShareQuery`: `?ios=chatgpt,millie` roundtrips cleanly, invalid IDs are filtered, and when `iosBrandIds` is empty/absent, the `iosBrandIds` key is omitted so `tests/export.test.ts` passes untouched.
3. `buildRotationPlan` & `generateRotationIcs`: year rollover (`2026-12-30` → `2027.01/02/03`), February clamping (`billingDay: 31`), `billingDay: 1` D-2 clamping (never emits day `0`), `multi-pool` with 4 OTTs puts 4th brand in `deferredBrandIds`, and `slot-conflict` on default combo saves `17,700원`.
4. `extractCrossDataDiscoveries`: `rankPriceInversions` excludes `lowKrw <= 0` (`coupang-play` 0원 AVOD) so `ratio` is always finite; `coMentionBundleCliffs` returns exact 3 pairs with `>= 50%` savings.
5. `buildRedPenDiagnosis`: sum of `lineItems[].optimalAllocatedKrw` equals `result.optimalTotalKrw` to the exact 1 won; `potentialAppStoreTaxKrw` is NOT added to `totalHeadlineCutKrw`.

---

### Task 1: Statement Parser, Red-Pen Diagnosis, Share State `ios`, and Receipt SVG

**Files:**
- Create: `src/engine/statementParser.ts`, `src/engine/redPenDiagnosis.ts`, `tests/v5-engines.test.ts`
- Modify: `src/engine/types.ts`, `src/engine/shareState.ts`, `src/engine/receipt.ts`

**Interfaces:**
- Produces:
  - `ShareState.iosBrandIds?: string[]`
  - `ReceiptPayload.{personaTitle?, bundleMissTaxKrw?, aiPopularityTaxKrw?, confirmedAppStoreTaxKrw?, originalPaidTotalKrw?}`
  - `SAMPLE_STATEMENTS: SampleStatementDef[]`
  - `parseBillingStatement(rawText: string, catalog?: CatalogLedger, fxRate?: number): ParsedStatementResult`
  - `buildRedPenDiagnosis(args: { result: OptimizeResult; swaps: SwapSuggestion[]; detectedIosBrandIds: string[]; pastedAmountsByBrand?: Record<string, number>; snapshot: SnapshotData; catalog?: CatalogLedger; fxRate: number }): RedPenDiagnosis`

- [ ] **Step 1: Write failing tests in `tests/v5-engines.test.ts`** covering aliases, comma protection, `Apple Music` non-false-positive, USD conversion, iOS share query omission/roundtrip, exact allocation sum, potential vs confirmed iOS tax separation, all 5 persona stamps, and upgraded receipt SVG.
- [ ] **Step 2: Run `npx vitest run tests/v5-engines.test.ts`** and confirm FAIL.
- [ ] **Step 3: Implement `types.ts`, `shareState.ts`, `statementParser.ts`, `redPenDiagnosis.ts`, and `receipt.ts`.**
- [ ] **Step 4: Run `npx vitest run tests/v5-engines.test.ts tests/export.test.ts tests/review-fixes.test.ts`** and confirm PASS.
- [ ] **Step 5: Commit.**

---

### Task 2: 3-Month Subscription Rotation, Multi-Event `.ics`, and Cross-Data Discoveries

**Files:**
- Create: `src/engine/rotation.ts`
- Modify: `src/engine/ics.ts`, `src/engine/aiTax.ts`, `tests/v5-engines.test.ts`

**Interfaces:**
- Produces:
  - `buildRotationPlan(args: { selectedBrandIds: string[]; constraints: UserConstraints; snapshot: SnapshotData; catalog?: CatalogLedger; billingDay?: number }): RotationPlan`
  - `generateRotationIcs(plan: RotationPlan, billingDay: number, now?: Date): string`
  - `extractCrossDataDiscoveries(snapshot: SnapshotData, constraints: UserConstraints, catalog?: CatalogLedger): CrossDataDiscoverySet`
  - `computeWeeklyReceiptImpact(selectedBrandIds: string[], constraints: UserConstraints, snapshot: SnapshotData, catalog?: CatalogLedger): WeeklyReceiptImpact`

- [ ] **Step 1: Add failing tests to `tests/v5-engines.test.ts`** for `slot-conflict` default combo (`163,800 → 146,100`, `-17,700원`), `multi-pool` 4 OTTs (`deferredBrandIds` contains `wavve`), `graph-rotation`, `single-fixed`, year rollover, D-2 clamping for `billingDay: 1` & `31`, `coMentionBundleCliffs` top 3 `>= 50%`, `rankPriceInversions` 4 finite ratios excluding 0원, and `computeWeeklyReceiptImpact` expiry eligibility.
- [ ] **Step 2: Run `npx vitest run tests/v5-engines.test.ts`** and confirm FAIL.
- [ ] **Step 3: Implement `rotation.ts`, `ics.ts`, and `aiTax.ts` extensions.**
- [ ] **Step 4: Run `npx vitest run tests/v5-engines.test.ts tests/ai-tax.test.ts tests/export.test.ts`** and confirm PASS.
- [ ] **Step 5: Commit.**

---

### Task 3: Extract `useEditionData`, Delete Dead Code, Upgrade CSS & Header/Banner

**Files:**
- Create: `src/hooks/useEditionData.ts`
- Delete: `src/components/FlexibilityAuditTab.tsx`
- Modify: `src/styles/theme.css`, `src/components/SiteHeader.tsx`, `src/components/DataStatusBanner.tsx`

- [ ] **Step 1: Delete unused `src/components/FlexibilityAuditTab.tsx`.**
- [ ] **Step 2: Create `src/hooks/useEditionData.ts`** encapsulating edition/catalog fetch, 800ms slow timer, `AbortController`, schema validation, fallback/error state, retry, and rank-change notice.
- [ ] **Step 3: Add `.redpen-strike`, `.redpen-stamp`, `.mobile-tab-bar`, and `@media (max-width: 767px)` rules to `src/styles/theme.css`.**
- [ ] **Step 4: Rename `'질문 감사'` → `'질문·근거'` in `SiteHeader.tsx` and add optional `weeklyImpact` strip to `DataStatusBanner.tsx`.**
- [ ] **Step 5: Run `npx tsc --noEmit` and commit.**

---

### Task 4: Build v5.0 Home Components, Upgrade Receipt, Wire `HomePage` & `App`

**Files:**
- Create: `src/components/RedPenHero.tsx`, `src/components/RotationTimelinePanel.tsx`, `src/components/CrossDataDiscoveries.tsx`
- Modify: `src/components/ReceiptSidebar.tsx`, `src/pages/HomePage.tsx`, `src/App.tsx`
- Delete: `src/components/AiTaxHero.tsx`, `src/components/GenRankDiscoveries.tsx`

- [ ] **Step 1: Create `RedPenHero.tsx`** (compact 1-line hero, mobile summary strip, card-statement paste box + 3 sample buttons + parse status).
- [ ] **Step 2: Upgrade `ReceiptSidebar.tsx`** (red-pen stamp, strikethrough original total, 3-tax breakdown, line-item corrections, iOS toggle checkboxes, upgraded SVG/PNG export).
- [ ] **Step 3: Create `RotationTimelinePanel.tsx`** (3-month timeline, comparison bar, `deferredBrandIds` notice, billing day selector, `[3개월 교체 캘린더(.ics) 저장]`).
- [ ] **Step 4: Create `CrossDataDiscoveries.tsx`** (asymmetric 60/40 + bottom band layout: bundle cliffs, rank-price inversions, citation blind spot).
- [ ] **Step 5: Wire `HomePage.tsx` (with sticky mobile 3-tab jump bar) and `App.tsx` (using `useEditionData`, keeping `STORAGE_SAVED_KEY`), delete `AiTaxHero.tsx` and `GenRankDiscoveries.tsx`.**
- [ ] **Step 6: Run `npx tsc --noEmit` and commit.**

---

### Task 5: Update SEO/OG Home Copy and Full Test Suite

**Files:**
- Modify: `server/seo.ts`, `server/og.ts`, `tests/ui-ssr-render.test.ts`, `tests/snapshot-render.test.ts`

- [ ] **Step 1: Update `server/seo.ts` (`case 'home'`) and `server/og.ts` (`kind === 'home'`) for v5.0 copy.**
- [ ] **Step 2: Update `tests/ui-ssr-render.test.ts` and `tests/snapshot-render.test.ts` for v5.0 components, home assertions, no 6-model switcher, and visible text budget.**
- [ ] **Step 3: Run `npm run check-catalog -- --offline-audit && npm test && npm run build`.**
- [ ] **Step 4: Commit.**

---

### Task 6: Real Browser Verification, Desktop/Mobile Screenshots, Compact `README.md` (≤ 4.5 KB)

**Files:**
- Create: `docs/screenshots/desktop-home.png`, `docs/screenshots/mobile-home.png`
- Modify: `README.md`

- [ ] **Step 1: Start built server transiently on port `8099`, run Playwright verification (console errors = 0, overflow = 0px, Sample 1/2 interactive flows), and capture `desktop-home.png` (`1440×900`) and `mobile-home.png` (`375×812`). Stop server cleanly.**
- [ ] **Step 2: Visually inspect both PNGs with `view_file` and fix any visual defect.**
- [ ] **Step 3: Rewrite `README.md` to `<= 4500` bytes with screenshots at top, run commands in lines 15–38, GenRank API v2 table, and key file map.**
- [ ] **Step 4: Run final gate (`wc -c README.md`, `rg -n "GENRANK_API_KEY" src server scripts tests`, `npm run check-catalog -- --offline-audit && npm test && npm run build`, `git status`) and commit.**
