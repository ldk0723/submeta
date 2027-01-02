# SubMeta v4.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** AI 추천세 실측·6개 AI 모델 비교·GenRank 4대 실측 발견을 첫 화면에 전면 배치하고, 기존 Express 5 + Vite 6 + React 19 스택에 전 라우트 SSR, 개별 SEO URL(69개), 동적 `1200×630` OG PNG, 모바일 최적화, API 지연·오류·빈 결과 UI를 구축한다.

**Architecture:** `src/engine/aiTax.ts`가 GenRank 스냅샷에서 동적 카테고리 1위·모델별 추천 조합·4대 실측 발견·주간 순위 변동을 산출하고, 공용 라우터 `src/router.ts`와 `src/entry-server.tsx`/`src/entry-client.tsx`가 Express SSR(`renderToString`) + `hydrateRoot`를 수행한다. `server/seo.ts`와 `server/og.ts`(`@resvg/resvg-js` + SIL OFL 경량 한글 폰트, 시스템 Noto CJK 폴백)가 페이지별 메타·`robots.txt`·`sitemap.xml`·동적 PNG 공유 이미지를 제공한다.

**Tech Stack:** TypeScript 5.7, React 19, Express 5, Vite 6 (`--ssr`), Tailwind CSS v4, `@resvg/resvg-js`, Vitest 3, Bun / Node 22.

**Spec:** `docs/superpowers/specs/2026-12-30-submeta-v4-ssr-ai-tax-design.md`

---

## Global Constraints

- 전 라우트 SSR(`renderToString` + `hydrateRoot`), 하이드레이션 불일치 경고 0건; 초기 렌더에서 `Date.now()`/`window`/`localStorage` 직접 참조 금지(`localStorage` 복원은 마운트 후 `useEffect` 전용).
- GenRank.com 정식 딥링크 규칙: 카테고리 `https://www.genrank.com/ko-kr/c/${categoryKey}`, 브랜드 `https://www.genrank.com/ko-kr/e/${encodeURIComponent(genrankSlug)}`, 질문 `https://www.genrank.com/ko-kr/q/${encodeURIComponent(questionSlug)}`.
- 모든 데이터 블록 옆에 `측정 주: {weekStart} (GenRank v{methodologyVersion})`와 GenRank.com 원문 링크 상시 노출.
- 브랜드 정식 URL은 영문 `brand.id`(`/brands/:id`); 한글/GenRank 슬러그는 `301` 리다이렉트; `?view=budget|benefits|split` → `/tools/{view}` `301`, `?view=picker|routes|swap|receipt` → `/` `301`; 미매칭 경로 HTTP `404` + `<meta name="robots" content="noindex" />`.
- 정상 색인 페이지(69개 URL)에 `noindex` 금지; `sitemap.xml`은 정식 URL 69개, `lastmod = snapshot.weekStart`.
- OG PNG `1200×630`, `@resvg/resvg-js`, 경량 SIL OFL 한글 폰트(`server/assets/` ~500KB 이하 + 시스템 Noto CJK 폴백 자동 탐지), LRU 캐시 최대 100장, `Cache-Control: public, max-age=3600`, 모든 SVG 주입 문자열 XML 이스케이프.
- 금지 디자인: 보라색/파란색 그라데이션, 이모지 아이콘, 한쪽에 색 띠를 두른 카드, 균일 카드·숫자 격자, 빛나는 유리 상자(`gogung-glass-card` 및 `backdrop-blur` 글래스모피즘). 팔레트: `#EFECE7`, `#F7F3EC`, `#191715`, `#59534B`, `#DCD5C9`, `#C43A24`, `#146B4A`, `#9A5200`.
- 금지 문구: `"AI 기반"`, `"한눈에"`, `"인사이트"`, `"스마트한"`, 기술 스택/인프라명(`React`, `Vite`, `Express`, `Tailwind`, `SSR`, `Cloud Run`, `GitHub Raw`), 내용 없는 빈 칸·예시 문구.
- 보안·재배포: `GENRANK_API_KEY`는 오직 `server/genrank.ts`에서만 읽고 클라이언트 번들/`__SUBMETA_STATE__`/API 응답/로그 노출 금지; AI 답변 원문은 100자 이내 발췌만 허용; `safeJson` 이스케이프(`<` → `\u003c`, `>` → `\u003e`, `&` → `\u0026`, `U+2028` → `\\u2028`, `U+2029` → `\\u2029`).
- 반응형·접근성: `375px~430px` 및 `1280×800` 가로 넘침 0px, 주요 터치 타깃 `≥ 44px`, WCAG AA 대비율 `≥ 4.5:1`, `prefers-reduced-motion: reduce` 존중.
- API 상태 처리: `stale: true` + `source: 'snapshot' | 'local'`은 정상 상태로 간주해 오류 배너 미표시; 클라이언트 fetch 오류 또는 `source === 'fallback'`일 때만 `role="alert"` 경고 배너 + `[다시 시도]`; 800ms 초과 지연 시 `role="status"` 로딩 알림; 강제 업스트림 리프레시 엔드포인트 없이 `cache: 'no-store'` 재요청.
- CI 호환: 신규 런타임 패키지 추가 시 `bun.lock` 갱신, `npm run check-catalog -- --offline-audit`, `npm test`, `npm run build` 전부 통과.

## Review Focus

1. **잘못된 퍼센트 인코딩·미존재 슬러그 URL** (`/brands/%E0%A4%A`, `/questions/%ZZ`, `/og/brand/unknown.png`) → `URIError`/HTTP 500 없이 HTTP 404 반환 (Task 2, 3, 6 테스트).
2. **정상 콜드스타트·일요일 KST·`GENRANK_API_KEY` 미설정의 `stale: true` + `source: 'snapshot' | 'local'`** → `role="alert"` 오류 배너를 띄우지 않고 기준일 정보만 표시; 실제 fetch 오류 또는 `source === 'fallback'`일 때만 `role="alert"` 표시 (Task 4 테스트).
3. **SSR/클라이언트 하이드레이션 불일치 및 JSON 스크립트 XSS** (`useScrollReveal` 초기값 `typeof window === 'undefined'` 분기 버그, `</script>`/`U+2028`/`U+2029` 포함 상태 직렬화) → 서버·클라이언트 동일 초기 마크업 및 XSS 무해화 (Task 3, 4, 6, 7 테스트).
4. **향후 API 응답의 미등록 모델 surface ID 또는 빈 `rankings`/`matrix`** → `computeAiModelProfiles`·`extractGenRankDiscoveries`·`getDynamicAiRank1ByCategory`가 `NaN`/`Infinity`/크래시 없이 안전 폴백 (Task 1 테스트).
5. **프록시 HTTPS(`X-Forwarded-Proto`) / `PUBLIC_ORIGIN` 오리진 해석 및 `express.static`의 `/` 가로채기** → `canonical`/`og:image`/`robots.txt`/`sitemap.xml`이 올바른 origin을 사용하고, `GET /`가 정적 빈 `dist/client/index.html`로 우회되지 않음 (Task 3, 6 테스트).

---

## File Structure

| 파일 | 상태 | 단일 책임 |
| --- | --- | --- |
| `src/engine/aiTax.ts` | 생성 | GenRank 딥링크 헬퍼, 동적 AI 1위, 6모델 AI 추천세 프로필, 4대 실측 발견, 주간 순위 변동 계산 |
| `src/engine/optimizer.ts` | 수정 | `AI_RANK1_BY_CATEGORY` 삭제, `optimizeBundle(..., snapshot?)` 4번째 인자 추가 |
| `src/engine/types.ts` | 수정 | `ShareState.modelId?`, `InitialSsrState` 관련 공용 타입 |
| `src/engine/shareState.ts` | 수정 | 공유 쿼리 `m`(선택 AI 모델 ID) 직렬화·파싱 |
| `src/router.ts` | 생성 | 브라우저·서버 공용 URL 라우트 파서, 301 리다이렉트 해석, 경로 빌더 |
| `src/types/ssr.ts` | 생성 | `InitialSsrState`, `FetchStatus`, `PageRenderResult` 타입 |
| `server/seo.ts` | 생성 | origin 해석, `escapeJsonForHtml`, 페이지별 메타/JSON-LD, `robots.txt`, `sitemap.xml` |
| `server/og.ts` | 생성 | `@resvg/resvg-js` 기반 `1200×630` 동적 OG PNG 생성기 + LRU 캐시 |
| `server/assets/` | 생성 | SIL OFL 경량 한글 폰트 서브셋(선택/가능 시) + `LICENSE-OFL.txt` |
| `src/hooks/useMotion.ts` | 수정 | `useScrollReveal` 초기값 `true`로 수정해 하이드레이션 불일치 제거 |
| `src/styles/theme.css` | 수정 | 한지·먹·주홍 유지, 유리 상자(`gogung-glass-card`, `backdrop-blur`) 스타일 제거 |
| `src/components/SiteHeader.tsx` | 생성 | 실제 `<a>` 링크 기반 상단 내비게이션, 측정 주 배지, 모바일 메뉴 |
| `src/components/SiteFooter.tsx` | 생성 | 출처·측정 주·면책·GenRank 핵심 카테고리 링크 |
| `src/components/DataStatusBanner.tsx` | 생성 | 800ms 지연(`role="status"`), 오류/폴백(`role="alert"` + `[다시 시도]`), 주간 변동 요약 |
| `src/components/AiTaxHero.tsx` | 생성 | 구체적 사용자·순간, 한 줄 `<h1>`, 7종 AI 모델 스위처, 3단계 금액 비교, 출처/딥링크 |
| `src/components/GenRankDiscoveries.tsx` | 생성 | 첫 HTML 직접 노출 GenRank 4대 실측 발견 + 모델 격차 막대 비교 |
| `src/components/SubscriptionPicker.tsx` | 수정 | 브랜드 상세(`/brands/:id`) 링크 추가, 유리 효과 제거, 빈말 정리 |
| `src/components/RouteAndSwapPanel.tsx` | 수정 | 빈 선택/스왑 0건 안내 보강, 브랜드 상세 링크, 유리 효과 제거 |
| `src/components/ReceiptSidebar.tsx` | 수정 | 빈 선택 원클릭 복구 버튼, 측정 주·GenRank 원문 링크, 유리 효과 제거 |
| `src/components/BudgetRoom.tsx` | 수정 | `cheapestFallback` 최소 예산 맞추기 버튼, 금지 문구/유리 효과 정리 |
| `src/components/HiddenBenefitsRoom.tsx` | 수정 | 금지 문구/유리 효과 정리, 브랜드 상세 링크 연결 |
| `src/components/SplitRoom.tsx` | 수정 | 금지 문구/유리 효과 정리, 브랜드 상세 링크 연결 |
| `src/pages/HomePage.tsx` | 생성 | 1면 히어로 + 2단 진단 워크스페이스 + 4대 발견 + 도감 색인 + 모바일 하단 고정 바 |
| `src/pages/CategoriesPage.tsx` | 생성 | `/categories` 5개 카테고리 색인 목록 |
| `src/pages/CategoryDetailPage.tsx` | 생성 | `/categories/:key` 순위·유연성·그래프·매트릭스·인용·질문 상세 |
| `src/pages/BrandsPage.tsx` | 생성 | `/brands` 21개 브랜드 색인 목록(분야 필터) |
| `src/pages/BrandDetailPage.tsx` | 생성 | `/brands/:id` 순위·모델 지지·통신사별 최저가 표·동급 스왑·해지/가입 링크 |
| `src/pages/QuestionsPage.tsx` | 생성 | `/questions` 36개 실제 측정 질문 색인 목록 |
| `src/pages/QuestionDetailPage.tsx` | 생성 | `/questions/:slug` 감사 수치·100자 발췌·소속 분야 인기 브랜드 상세 |
| `src/pages/ToolPage.tsx` | 생성 | `/tools/budget|benefits|split` 공통 헤더/출처 래퍼 |
| `src/pages/NotFoundPage.tsx` | 생성 | HTTP 404 복구 페이지 |
| `src/App.tsx` | 수정 | `InitialSsrState` 기반 전 라우트 통합, `localStorage` `useEffect` 복원, `fetchState` 상태 기계 |
| `src/entry-server.tsx` | 생성 | `renderApp(url, initialState)` SSR 엔트리 |
| `src/entry-client.tsx` | 생성 | `__SUBMETA_STATE__` 파싱 + `hydrateRoot` (개발 모드 `createRoot` 폴백) |
| `index.html` | 수정 | `<!--head-tags-->`, `<!--app-html-->`, `<!--initial-state-->` 플레이스홀더 |
| `vite.config.ts` | 수정 | `dist/client` 출력, SSR 빌드 호환 |
| `package.json`, `bun.lock` | 수정 | `@resvg/resvg-js` 추가, SSR 포함 `build` 스크립트 |
| `server/index.ts` | 수정 | `trust proxy`, `static({ index: false })`, `robots.txt`, `sitemap.xml`, OG PNG, 301/404, SSR catch-all, `POST /api/diagnose`에 `snapshot` 전달 |
| `README.md` | 수정 | 사용자·순간, 개별 URL 목록, GenRank API 표, SSR 빌드·실행법, `PUBLIC_ORIGIN` 안내 |
| `src/components/HorizontalGallery.tsx`, `HeroAuditHeader.tsx`, `GenRankProofDrawer.tsx`, `src/main.tsx` | 삭제 | v4.0 구조로 대체 |
| `tests/ai-tax.test.ts`, `tests/router.test.ts`, `tests/seo-og.test.ts`, `tests/ui-ssr-render.test.ts`, `tests/ssr-seo.test.ts` | 생성 | 신규 단위·SSR·SEO·OG·렌더 테스트 |
| `tests/snapshot-render.test.ts` | 수정 | `HeroAuditHeader` 제거에 따른 최소 단언 갱신 |

---

### Task 1: GenRank 실데이터 엔진 (`aiTax.ts` + `optimizer.ts` 확장)

**Files:**
- Create: `src/engine/aiTax.ts`
- Modify: `src/engine/optimizer.ts:28-35`, `src/engine/optimizer.ts:349-442`
- Test: `tests/ai-tax.test.ts`

**Interfaces:**
- Consumes: `DEFAULT_CATALOG`, `getBrandDirectPriceKrw`, `optimizeBundle`, `findSwapSuggestions`, `SnapshotData`, `CatalogLedger`, `UserConstraints`, `UiCategory`, `GenRankCategoryKey`, `OptimizeResult`, `SwapSuggestion`.
- Produces (exported from `src/engine/aiTax.ts`):
  - `genrankCategoryUrl(categoryKey: GenRankCategoryKey): string`
  - `genrankEntityUrl(genrankSlug: string): string`
  - `genrankQuestionUrl(questionSlug: string): string`
  - `formatModelSurfaceLabel(modelId: string): string`
  - `getDynamicAiRank1ByCategory(snapshot: SnapshotData, catalog?: CatalogLedger): Partial<Record<UiCategory, string>>`
  - `getDefaultConsensusBrandIds(snapshot: SnapshotData | null, catalog?: CatalogLedger): string[]`
  - `interface AiModelPick { uiCategory: UiCategory; brandId: string; brandName: string; genrankSlug: string; rank: number | null; mentions: number | null; trials: number | null; directPriceKrw: number; iosPriceKrw: number }`
  - `interface AiModelProfile { id: string; label: string; modelId: string | null; picks: AiModelPick[]; brandIds: string[]; directTotalKrw: number; iosTotalKrw: number; optimalResult: OptimizeResult; topSwap: SwapSuggestion | null; afterSwapTotalKrw: number; monthlyAiTaxKrw: number; monthlyAiTaxWithSwapKrw: number; annualAiTaxWithSwapKrw: number }`
  - `computeAiModelProfiles(snapshot: SnapshotData, constraints: UserConstraints, catalog?: CatalogLedger): AiModelProfile[]`
  - `interface ModelGapItem { brandId: string; brandName: string; genrankSlug: string; genrankCategoryKey: GenRankCategoryKey; rank: number | null; spreadPctPoint: number; maxModelId: string; maxModelLabel: string; maxMentions: number; maxTrials: number; maxPct: number; minModelId: string; minModelLabel: string; minMentions: number; minTrials: number; minPct: number }`
  - `interface GenRankDiscoverySet { consensus: AiModelProfile; nonMembershipAudit: { totalResponses: number; officialMentions: number; officialRatePct: number; inAppWarningMentions: number; priceMentions: number; sampleQuestionSlugs: string[] }; globalAudit: SnapshotData['globalAudit']; modelDisagreements: ModelGapItem[] }`
  - `extractGenRankDiscoveries(snapshot: SnapshotData, constraints: UserConstraints, catalog?: CatalogLedger): GenRankDiscoverySet`
  - `interface WeeklyMover { brandId: string; brandName: string; genrankSlug: string; genrankCategoryKey: GenRankCategoryKey; uiCategory: UiCategory; previousRank: number; rank: number; delta: number }`
  - `extractWeeklyMovers(snapshot: SnapshotData, catalog?: CatalogLedger): WeeklyMover[]`
- Produces (modified in `src/engine/optimizer.ts`):
  - `optimizeBundle(rawBrandIds: string[], constraints: UserConstraints, catalogOrOffers?: CatalogLedger | OfferDef[], snapshot?: SnapshotData | null): OptimizeResult` (hardcoded `AI_RANK1_BY_CATEGORY` removed; when `snapshot` is absent/null, `aiRank1TotalKrw = directTotalKrw`).

- [ ] **Step 1: Write failing tests in `tests/ai-tax.test.ts`**

Assertions to pin against real `data/snapshot.json` (`fxRate: 1450`, `referenceDate: '2026-12-30'`, `carrier: 'MVNO'`, `allowAds: true`):
1. `genrankCategoryUrl('software-ai-assistants') === 'https://www.genrank.com/ko-kr/c/software-ai-assistants'`, `genrankEntityUrl('리디셀렉트') === 'https://www.genrank.com/ko-kr/e/%EB%A6%AC%EB%94%94%EC%85%80%EB%A0%89%ED%8A%B8'`, `genrankQuestionUrl('ai-assistants-best-general') === 'https://www.genrank.com/ko-kr/q/ai-assistants-best-general'`.
2. `getDynamicAiRank1ByCategory(realSnapshot, DEFAULT_CATALOG)` equals `{ ott: 'netflix', music: 'spotify', reading: 'millie', ai: 'chatgpt', membership: 'naver-membership' }`.
3. `getDefaultConsensusBrandIds(realSnapshot, DEFAULT_CATALOG)` equals `['chatgpt', 'netflix', 'spotify', 'millie']`.
4. `computeAiModelProfiles(realSnapshot, constraints, DEFAULT_CATALOG)` returns 7 profiles (`consensus` + 6 surfaces); `consensus` has `directTotalKrw === 69200`, `iosTotalKrw === 73300`, `optimalResult.optimalTotalKrw === 54600`, `monthlyAiTaxKrw === 14600`, `afterSwapTotalKrw === 42500`, `monthlyAiTaxWithSwapKrw === 26700`, `annualAiTaxWithSwapKrw === 320400`, `topSwap.toBrandId === 'gemini'`.
5. `extractGenRankDiscoveries` returns `nonMembershipAudit.totalResponses === 48`, `officialMentions === 3`, `officialRatePct === 6.3`, `globalAudit.hubInMembershipTop25 === 0`, `globalAudit.unofficialCitationCount === 3`, `globalAudit.unofficialDomains` includes `'pickle.plus'`, `modelDisagreements` top 3 are `genie` (`75`), `flo` (`71`), `wavve` (`61`).
6. `extractWeeklyMovers` returns movers sorted by `Math.abs(delta)` descending, first item is `coupang-wow` (`previousRank: 1, rank: 3, delta: -2`), and includes `spotify` (`+1`), `claude` (`+1`), `ridi-select` (`+1`).
7. Edge case (Review Focus #4): unknown surface ID (`'vendor/future-model-9'`) and empty `rankings`/`matrix` snapshot produce safe labels, no `NaN`/`Infinity`, and zero throws.
8. `optimizeBundle(['spotify'], constraints, DEFAULT_CATALOG)` (no `snapshot`) sets `aiRank1TotalKrw === directTotalKrw` (`11900`), while passing `realSnapshot` uses the dynamic rank-1 map.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ai-tax.test.ts`
Expected: FAIL (`Cannot find module '../src/engine/aiTax'`)

- [ ] **Step 3: Implement `src/engine/aiTax.ts` and update `src/engine/optimizer.ts`**

- Implement the exact exports listed in Interfaces above.
- Model label map: `'openai/gpt-6-luna' -> 'GPT'`, `'anthropic/claude-haiku-5.5' -> 'Claude'`, `'google/gemini-3.5-flash-lite' -> 'Gemini'`, `'serpapi/google-ai-overview' -> 'Google AI 요약'`, `'serpapi/naver-ai-overview' -> '네이버 AI 요약'`, `'serpapi/naver-ai-mode' -> '네이버 AI 모드'`; fallback parses segment after `/`.
- Avoid circular import: `src/engine/optimizer.ts` computes dynamic rank-1 inline from `snapshot.categories` or calls a tiny helper with no reverse import from `aiTax.ts`.
- Delete `AI_RANK1_BY_CATEGORY` from `src/engine/optimizer.ts`.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/ai-tax.test.ts tests/engine.test.ts tests/review-fixes.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/engine/aiTax.ts src/engine/optimizer.ts tests/ai-tax.test.ts
git commit -m "feat: add dynamic GenRank AI tax, 6-model profiles, and discoveries engine"
```

---

### Task 2: 공용 라우터 & 공유 쿼리 확장

**Files:**
- Create: `src/router.ts`
- Modify: `src/engine/types.ts` (add `modelId?: string` to `ShareState`)
- Modify: `src/engine/shareState.ts:9-75`
- Test: `tests/router.test.ts`

**Interfaces:**
- Consumes: `CatalogLedger`, `SnapshotData`, `GenRankCategoryKey`, `ShareState`.
- Produces (exported from `src/router.ts`):
  - `type ToolKey = 'budget' | 'benefits' | 'split'`
  - `type RouteMatch = | { kind: 'home' } | { kind: 'categories' } | { kind: 'category'; categoryKey: GenRankCategoryKey } | { kind: 'brands' } | { kind: 'brand'; brandId: string } | { kind: 'questions' } | { kind: 'question'; slug: string } | { kind: 'tool'; tool: ToolKey } | { kind: 'not-found'; pathname: string }`
  - `parseRoute(pathname: string, snapshot: SnapshotData, catalog: CatalogLedger): RouteMatch`
  - `resolveRedirect(pathname: string, search: string, catalog: CatalogLedger): { location: string; status: 301 } | null`
  - `buildBrandPath(brandId: string): string`
  - `buildCategoryPath(categoryKey: GenRankCategoryKey): string`
  - `buildQuestionPath(slug: string): string`
  - `buildToolPath(tool: ToolKey): string`
- Produces (modified in `src/engine/shareState.ts`):
  - `serializeShareQuery` emits `m=<modelId>` when `state.modelId` is set and not `'consensus'`.
  - `parseShareQuery` parses `m` into `modelId` (default `undefined`).

- [ ] **Step 1: Write failing tests in `tests/router.test.ts`**

Assertions:
1. All 10 route shapes parse correctly (`/`, `/categories`, `/categories/software-ai-assistants`, `/brands`, `/brands/chatgpt`, `/questions`, `/questions/ai-assistants-best-general`, `/tools/budget`, `/tools/benefits`, `/tools/split`, `/unknown/path`).
2. `resolveRedirect` returns 301:
   - `('/', '?view=budget&c=SKT')` → `'/tools/budget?c=SKT'`
   - `('/', '?view=benefits')` → `'/tools/benefits'`
   - `('/', '?view=split')` → `'/tools/split'`
   - `('/', '?view=receipt&b=netflix')` → `'/?b=netflix'`
   - `('/', '?view=picker')` → `'/'`
   - `('/brands/%EB%84%B7%ED%94%8C%EB%A6%AD%EC%8A%A4', '')` → `'/brands/netflix'`
   - `('/brands/chatgpt-2', '?c=KT')` → `'/brands/chatgpt?c=KT'`
   - `('/brands/netflix', '')` → `null`
3. Malformed percent encoding (Review Focus #1): `parseRoute('/brands/%E0%A4%A', snapshot, catalog)` and `parseRoute('/questions/%ZZ', snapshot, catalog)` return `{ kind: 'not-found', ... }` without throwing `URIError`; `resolveRedirect('/brands/%E0%A4%A', '', catalog)` returns `null`.
4. `serializeShareQuery` + `parseShareQuery` round-trip `modelId: 'openai/gpt-6-luna'` via `m`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/router.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `src/router.ts`, update `src/engine/types.ts` and `src/engine/shareState.ts`**

Wrap all `decodeURIComponent` calls in a `safeDecodeURIComponent` helper returning `null` on `URIError`. Strip trailing slashes (except root `/`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/router.test.ts tests/export.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/router.ts src/engine/types.ts src/engine/shareState.ts tests/router.test.ts
git commit -m "feat: add shared SSR/client router with 301 canonical redirects and model query param"
```

---

### Task 3: SEO 메타 · 사이트맵 · robots · 동적 OG PNG

**Files:**
- Modify: `package.json`, `bun.lock` (add `@resvg/resvg-js`)
- Create: `server/seo.ts`, `server/og.ts`, `server/assets/` (optional lightweight SIL OFL Korean font subset ≤500KB + `LICENSE-OFL.txt`, if unavailable rely on automatic system Noto CJK detection)
- Test: `tests/seo-og.test.ts`

**Interfaces:**
- Consumes: `RouteMatch`, `buildBrandPath`, `buildCategoryPath`, `buildQuestionPath`, `buildToolPath`, `computeAiModelProfiles`, `extractGenRankDiscoveries`, `SnapshotData`, `CatalogLedger`, `UserConstraints`.
- Produces (exported from `server/seo.ts`):
  - `resolveOrigin(req: { protocol: string; get: (h: string) => string | undefined }, envOrigin?: string): string`
  - `escapeJsonForHtml(value: unknown): string`
  - `interface PageMeta { title: string; description: string; canonicalUrl: string; ogImageUrl: string; ogType: 'website' | 'article'; robots?: string; jsonLd: Record<string, unknown>[] }`
  - `buildPageMeta(args: { route: RouteMatch; origin: string; snapshot: SnapshotData; catalog: CatalogLedger; fxRate: number; referenceDate: string }): PageMeta`
  - `renderHeadTags(meta: PageMeta): string`
  - `buildRobotsTxt(origin: string): string`
  - `buildSitemapXml(origin: string, snapshot: SnapshotData, catalog: CatalogLedger): string`
- Produces (exported from `server/og.ts`):
  - `type OgKind = 'home' | 'brand' | 'category' | 'question' | 'tool'`
  - `buildOgSvg(payload: { eyebrow: string; title: string; metric: string; metricSub: string; footerLine: string }): string`
  - `createOgRenderer(options?: { fontFiles?: string[]; maxCacheEntries?: number }): { renderPng(args: { kind: OgKind; slug?: string; snapshot: SnapshotData; catalog: CatalogLedger; fxRate: number; referenceDate: string }): Buffer | null }`

- [ ] **Step 1: Install `@resvg/resvg-js` via Bun**

Run: `bun add @resvg/resvg-js`
Expected: `package.json` and `bun.lock` updated cleanly.

- [ ] **Step 2: Write failing tests in `tests/seo-og.test.ts`**

Assertions:
1. `resolveOrigin`: `envOrigin='https://submeta.cloud.run/'` wins over headers; without `envOrigin`, uses `X-Forwarded-Proto: https` + `Host: example.com` → `'https://example.com'` (Review Focus #5).
2. `escapeJsonForHtml({ a: '</script><script>\u2028\u2029&' })` contains no literal `</script>`, contains `\u003c/script\u003e`, `\u0026`, `\u2028`, `\u2029` (Review Focus #3).
3. `buildSitemapXml` contains exactly **69** `<loc>` entries, all starting with `origin`, all `<lastmod>2026-12-27</lastmod>`.
4. `buildRobotsTxt('https://submeta.cloud.run')` contains `Allow: /`, `Disallow: /api/`, and `Sitemap: https://submeta.cloud.run/sitemap.xml`.
5. `buildPageMeta` & `renderHeadTags`:
   - Home, category, brand, question, tool produce unique `title`/`description`/`og:image`, valid `application/ld+json`, and NO `noindex`.
   - `not-found` emits `<meta name="robots" content="noindex" />`.
6. `createOgRenderer().renderPng`:
   - `{ kind: 'home' }` and `{ kind: 'brand', slug: 'chatgpt' }` return non-empty `Buffer` starting with PNG magic bytes `0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A`.
   - Repeating the same request returns cached identical bytes.
   - `{ kind: 'brand', slug: 'does-not-exist' }` returns `null` (Review Focus #1).
7. `buildOgSvg` XML-escapes `<>&"'` in all fields.

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/seo-og.test.ts`
Expected: FAIL

- [ ] **Step 4: Implement `server/seo.ts` and `server/og.ts`**

- For Korean font loading in `server/og.ts`: check `server/assets/og-font.otf` / `.ttf` first, then system paths (`/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc`, `/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc`). Pass `font: { fontFiles, loadSystemFonts: true }` to `new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, ... })`.
- Implement simple `Map`-based LRU cache capped at `maxCacheEntries = 100`, keyed by `${kind}:${slug ?? 'home'}:${snapshot.weekStart}:${Math.round(fxRate / 10) * 10}`.
- Ensure `buildPageMeta` descriptions use concrete numbers from `snapshot` and contain zero banned buzzwords (`"AI 기반"`, `"한눈에"`, `"인사이트"`, `"스마트한"`).

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/seo-og.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add package.json bun.lock server/seo.ts server/og.ts tests/seo-og.test.ts
git commit -m "feat: add SEO meta generator, sitemap, robots.txt, and dynamic OG PNG renderer"
```

---

### Task 4: 시각 체계 정리 · SSR 안전 훅 · 핵심 UI 컴포넌트

**Files:**
- Modify: `src/hooks/useMotion.ts:137-155`
- Modify: `src/styles/theme.css`
- Create: `src/components/SiteHeader.tsx`
- Create: `src/components/SiteFooter.tsx`
- Create: `src/components/DataStatusBanner.tsx`
- Create: `src/components/AiTaxHero.tsx`
- Create: `src/components/GenRankDiscoveries.tsx`
- Modify: `src/components/SubscriptionPicker.tsx`
- Modify: `src/components/RouteAndSwapPanel.tsx`
- Modify: `src/components/ReceiptSidebar.tsx`
- Test: `tests/ui-ssr-render.test.ts`

**Interfaces:**
- Consumes: `aiTax.ts` types & helpers, `router.ts` path builders, `OptimizeResult`, `SwapSuggestion`, `SnapshotData`, `CatalogLedger`, `UserConstraints`.
- Produces:
  - `SiteHeader({ currentPath, weekStart, onNavigate, onRefresh?, refreshing? })`
  - `SiteFooter({ weekStart, methodologyVersion, catalogCheckedAt })`
  - `type FetchStatus = 'idle' | 'loading' | 'slow' | 'ready' | 'error' | 'fallback'`
  - `DataStatusBanner({ status, errorMessage, weekStart, editionSource, onRetry, movers, onNavigate })`
  - `AiTaxHero({ profiles, activeProfileId, onSelectProfile, onApplyProfile, weekStart, methodologyVersion, catalogCheckedAt, fxRate, onNavigate })`
  - `GenRankDiscoveries({ discoveries, weekStart, methodologyVersion, onNavigate })`
  - `SubscriptionPicker` gains optional `onNavigate?: (href: string) => void` for `/brands/:id` detail links.
  - `RouteAndSwapPanel` gains optional `onFillAiRank1?: () => void`, `onNavigate?: (href: string) => void`.
  - `ReceiptSidebar` gains optional `onFillAiRank1?: () => void`, `onApplyPreset?: () => void`, `onNavigate?: (href: string) => void`.

- [ ] **Step 1: Write failing tests in `tests/ui-ssr-render.test.ts`**

Assertions using `renderToStaticMarkup` on real `data/snapshot.json`:
1. `DataStatusBanner` with `status: 'ready'` and `editionSource: 'snapshot'` renders NO `role="alert"` element (Review Focus #2).
2. `DataStatusBanner` with `status: 'slow'` renders `role="status"` and `'지연되고 있습니다'`.
3. `DataStatusBanner` with `status: 'error'` and `status: 'fallback'` render `role="alert"` and `'다시 시도'`.
4. `AiTaxHero` renders the concrete user moment, one-line `<h1>`, `69,200`, `54,600`, `42,500`, `2026-12-27`, and all 7 model buttons.
5. `GenRankDiscoveries` renders `48`, `6.3%`, `0건`, `pickle.plus`, `3건`, `지니뮤직`, `75%p`, `FLO`, `71%p`, `Wavve`, `61%p`, and links to `/ko-kr/c/`, `/ko-kr/e/`, `/ko-kr/q/`.
6. Rendered HTML across `SiteHeader`, `SiteFooter`, `AiTaxHero`, `GenRankDiscoveries` contains zero banned words (`AI 기반`, `한눈에`, `인사이트`, `스마트한`, `React`, `Vite`, `Express`, `Tailwind`, `Cloud Run`, `GitHub Raw`) and zero `gogung-glass-card` / `backdrop-blur` classes.
7. `ReceiptSidebar` with empty `selectedBrandIds: []` renders empty-state prompt and `'AI 1위 조합 채우기'` button.
8. `useScrollReveal` returns consistent initial `revealed = true` (no `typeof window === 'undefined'` hydration mismatch branch — Review Focus #3).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ui-ssr-render.test.ts`
Expected: FAIL

- [ ] **Step 3: Update `useMotion.ts`, `theme.css`, existing 3 workspace components, and create the 5 new components**

- Remove `.gogung-glass-card`, `.gallery-hover-overlay`, and heavy `backdrop-blur` rules in `theme.css`; keep hanji `#EFECE7`, paper `#F7F3EC`, ink `#191715`, vermilion `#C43A24`, emerald `#146B4A`, amber `#9A5200`, receipt serration, and stamp badge styles.
- Keep `AiTaxHero` model switcher accessible (`role="tablist"` or `aria-pressed`), keyboard operable, and 44px minimum touch height on mobile.
- In `SiteHeader`, render real `<a href="...">` tags for `/`, `/categories`, `/brands`, `/questions`, `/tools/budget`, `/tools/benefits`, `/tools/split`. Intercept left clicks without modifier keys when `onNavigate` is provided.
- Copy rule check: replace any occurrence of `"AI 기반"`, `"한눈에"`, `"인사이트"`, `"스마트한"`, or emoji icons in modified components.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/ui-ssr-render.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useMotion.ts src/styles/theme.css src/components/SiteHeader.tsx src/components/SiteFooter.tsx src/components/DataStatusBanner.tsx src/components/AiTaxHero.tsx src/components/GenRankDiscoveries.tsx src/components/SubscriptionPicker.tsx src/components/RouteAndSwapPanel.tsx src/components/ReceiptSidebar.tsx tests/ui-ssr-render.test.ts
git commit -m "feat: add SSR-safe v4.0 hero, discoveries, status banner, and hanji editorial styling"
```

---

### Task 5: 개별 페이지 9종 · `App.tsx` 통합 · 레거시 컴포넌트 제거

**Files:**
- Create: `src/types/ssr.ts`
- Create: `src/pages/HomePage.tsx`
- Create: `src/pages/CategoriesPage.tsx`
- Create: `src/pages/CategoryDetailPage.tsx`
- Create: `src/pages/BrandsPage.tsx`
- Create: `src/pages/BrandDetailPage.tsx`
- Create: `src/pages/QuestionsPage.tsx`
- Create: `src/pages/QuestionDetailPage.tsx`
- Create: `src/pages/ToolPage.tsx`
- Create: `src/pages/NotFoundPage.tsx`
- Modify: `src/components/BudgetRoom.tsx` (add minimal-budget recovery button, remove glass blur/buzzwords)
- Modify: `src/components/HiddenBenefitsRoom.tsx` (brand links, remove glass blur/buzzwords)
- Modify: `src/components/SplitRoom.tsx` (brand links, remove glass blur/buzzwords)
- Modify: `src/App.tsx`
- Delete: `src/components/HorizontalGallery.tsx`, `src/components/HeroAuditHeader.tsx`, `src/components/GenRankProofDrawer.tsx`
- Modify: `tests/snapshot-render.test.ts`

**Interfaces:**
- Consumes: Task 1–4 exports.
- Produces:
  - `interface InitialSsrState { route: RouteMatch; pathname: string; search: string; snapshot: SnapshotData; catalog: CatalogLedger; fxRate: number; referenceDate: string; editionSource: 'snapshot' | 'live' | 'fallback'; catalogSource: 'local' | 'remote'; editionStale: boolean; catalogStale: boolean; lastRefreshedAt: string | null }`
  - `App({ initialState: InitialSsrState })`

- [ ] **Step 1: Update `tests/snapshot-render.test.ts` to render `App` across all major routes**

Assert `renderToStaticMarkup(React.createElement(App, { initialState }))` renders cleanly with real `data/snapshot.json` for:
- `/` (contains `69,200`, `54,600`, `pickle.plus`, `2026-12-27`, `lg:hidden` mobile sticky bar)
- `/categories` and `/categories/software-ai-assistants` (contains `/ko-kr/c/software-ai-assistants`, `/brands/chatgpt`, `/questions/`)
- `/brands` and `/brands/chatgpt` (contains `/ko-kr/e/chatgpt-2`, carrier comparison `알뜰폰`/`SKT`/`KT`/`LG U+`)
- `/questions` and `/questions/ai-assistants-best-general` (contains `/ko-kr/q/ai-assistants-best-general`, audit stats)
- `/tools/budget`, `/tools/benefits`, `/tools/split`
- `not-found` (contains recovery links `/`, `/categories`, `/brands`, `/questions`)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/snapshot-render.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `src/types/ssr.ts`, 9 pages in `src/pages/`, update `BudgetRoom`/`HiddenBenefitsRoom`/`SplitRoom`/`App.tsx`, and delete 3 legacy components**

Key behaviors in `src/App.tsx`:
- Default `selectedBrandIds` when `?b=` is absent: `getDefaultConsensusBrandIds(snapshot, catalog)` (matches hero `69,200 → 54,600` on first HTML paint).
- `localStorage` reads/writes (`saved-combo`, `checked-steps`, `owned-cards`, `last-ranks`) happen strictly inside `useEffect`.
- Client-side navigation via `History.pushState` + `popstate`, resolving canonical redirects seamlessly.
- `fetchData(isRetry)`: fetches `/api/edition` and `/api/catalog` with `{ cache: 'no-store' }`; sets 800ms timer to switch `fetchStatus` to `'slow'`; on error sets `'error'` with concrete message; on `source === 'fallback'` sets `'fallback'`; on `source: 'snapshot' | 'live'` with `stale: true` keeps `'ready'` (no error alert).

- [ ] **Step 4: Run tests to verify pass**

Run: `npx vitest run tests/snapshot-render.test.ts tests/ui-ssr-render.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A src/ tests/snapshot-render.test.ts
git commit -m "feat: add 9 SSR pages, integrate App state machine, and remove gallery legacy components"
```

---

### Task 6: Express SSR 진입점 · 빌드 파이프라인 · 통합 테스트

**Files:**
- Modify: `index.html`
- Create: `src/entry-server.tsx`
- Create: `src/entry-client.tsx`
- Delete: `src/main.tsx`
- Modify: `vite.config.ts`
- Modify: `package.json`
- Modify: `server/index.ts`
- Test: `tests/ssr-seo.test.ts`

**Interfaces:**
- Consumes: `App`, `InitialSsrState`, `parseRoute`, `resolveRedirect`, `resolveOrigin`, `escapeJsonForHtml`, `buildPageMeta`, `renderHeadTags`, `buildRobotsTxt`, `buildSitemapXml`, `createOgRenderer`.
- Produces:
  - `src/entry-server.tsx`: `renderApp(initialState: InitialSsrState): string`
  - `server/index.ts`: `createApp(deps?: AppDependencies)` where `AppDependencies` adds optional `ssrTemplate?: string`, `ssrRenderer?: (state: InitialSsrState) => string`, `ogRenderer?: ReturnType<typeof createOgRenderer>`, `publicOrigin?: string`.
  - `package.json` `scripts.build`: `tsc --noEmit && vite build --outDir dist/client && vite build --ssr src/entry-server.tsx --outDir dist/server && esbuild server/index.ts --bundle --platform=node --format=esm --packages=external --outfile=dist-server/index.mjs`.

- [ ] **Step 1: Write failing end-to-end HTTP tests in `tests/ssr-seo.test.ts`**

Using `createApp({ editionStore, fxRateProvider, ssrTemplate, ssrRenderer: renderApp, publicOrigin: 'https://submeta.cloud.run' })` on ephemeral localhost port:
1. `GET /` returns 200 HTML containing `69,200`, `54,600`, `2026-12-27`, `/ko-kr/c/`, `/ko-kr/e/`, `/ko-kr/q/`, `<link rel="canonical" href="https://submeta.cloud.run/"`, `og:image`, `application/ld+json`, `__SUBMETA_STATE__`, NO `noindex`, NO test secret `API_KEY_NEVER_LEAK`.
2. `GET /categories/software-ai-assistants`, `GET /brands/chatgpt`, `GET /questions/ai-assistants-best-general`, `GET /tools/budget` return 200 with page-specific titles, descriptions, canonicals, and `og:image`.
3. `GET /?view=budget` → 301 `Location: /tools/budget`; `GET /brands/%EB%84%B7%ED%94%8C%EB%A6%AD%EC%8A%A4` → 301 `Location: /brands/netflix` (`redirect: 'manual'`).
4. `GET /does-not-exist`, `GET /brands/%E0%A4%A`, `GET /questions/%ZZ` → 404 HTML containing `noindex` and recovery links (Review Focus #1).
5. `GET /robots.txt` → 200 containing `Sitemap: https://submeta.cloud.run/sitemap.xml`.
6. `GET /sitemap.xml` → 200 XML containing 69 `<loc>` entries.
7. `GET /og.png` and `GET /og/brand/chatgpt.png` → 200 `image/png` with PNG magic bytes; `GET /og/brand/missing.png` → 404.
8. `POST /api/diagnose` passes `edition.snapshot` into `optimizeBundle` so `result.aiRank1TotalKrw` reflects dynamic snapshot rank 1.
9. XSS check: injecting `</script><script>alert(1)</script>` into a mock question text leaves no unescaped `</script>` inside `__SUBMETA_STATE__` (Review Focus #3).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ssr-seo.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement `index.html`, `src/entry-server.tsx`, `src/entry-client.tsx`, delete `src/main.tsx`, update `vite.config.ts`, `package.json`, `server/index.ts`**

- In `server/index.ts`:
  - `app.set('trust proxy', 1);`
  - Mount `express.static(clientDistDir, { index: false })` so `GET /` ALWAYS executes the SSR handler (Review Focus #5).
  - Resolve `referenceDate` once per request in KST (`YYYY-MM-DD`) and pass identical value into `initialState` and `buildPageMeta`.
  - Load `dist/client/index.html` and `dist/server/entry-server.js` lazily when DI overrides are not supplied.
  - Ensure `GENRANK_API_KEY` is never read outside `server/genrank.ts`.

- [ ] **Step 4: Run test & full build**

Run: `npx vitest run tests/ssr-seo.test.ts tests/server.test.ts && npm run build`
Expected: PASS and `dist/client`, `dist/server/entry-server.js`, `dist-server/index.mjs` created cleanly.

- [ ] **Step 5: Commit**

```bash
git add index.html src/entry-server.tsx src/entry-client.tsx vite.config.ts package.json server/index.ts tests/ssr-seo.test.ts
git rm src/main.tsx
git commit -m "feat: wire Express SSR pipeline, SEO endpoints, OG PNG routes, and build scripts"
```

---

### Task 7: `README.md` 업데이트 · 전체 자동 검증 · 브라우저 검증

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update `README.md`**

Add/update sections:
- 구체적 사용자와 여는 순간, 한 줄 정의
- 공개 URL 구조 표(`/`, `/categories`, `/categories/:key`, `/brands`, `/brands/:id`, `/questions`, `/questions/:slug`, `/tools/budget|benefits|split`, `/robots.txt`, `/sitemap.xml`, `/og.png`)
- GenRank API v2 활용 표 유지 + `PUBLIC_ORIGIN` 환경 변수 설명 + SSR 빌드/실행 명령

- [ ] **Step 2: Run full automated checks**

Run: `npm run check-catalog -- --offline-audit && npm test && npm run build`
Expected: All pass with 0 failures and 0 TypeScript errors.

- [ ] **Step 3: Start built server and verify in headless browser (`1280×800`, `390×844`)**

- Start `PORT=8099 npm start` (daemon), verify via browser subagent:
  - Console errors and React hydration warnings: `0`
  - `/` first view shows concrete moment, `<h1>`, AI tax comparison, 7-model switcher, workspace, receipt, 4 GenRank discoveries, `측정 주: 2026-12-27`, and GenRank links
  - Switching model (`Claude`), toggling a brand, clicking 1-click swap, opening `/brands/chatgpt`, `/categories/software-ai-assistants`, `/questions/ai-assistants-best-general`, and `/does-not-exist` (404 recovery)
  - Mobile `390×844`: `document.documentElement.scrollWidth <= window.innerWidth` (0px horizontal overflow) and bottom sticky summary bar visible
- Stop daemon server cleanly after verification.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: update README with v4.0 SSR routes, AI tax workflow, and verification notes"
```

---

## Self-Review Check

- **Spec coverage:** §1.2–1.4(사용자·순간·한 줄·재방문) → Task 4/5/7; §2(금지 디자인·문구·보안·CI) → Global Constraints + Task 3/4/6/7; §4(`aiTax.ts`·`optimizer.ts`·4대 발견·주간 변동·딥링크) → Task 1; §5(라우터·301·404·SSR·`robots.txt`·`sitemap.xml`·OG PNG) → Task 2/3/6; §6(시각 체계·홈·개별 9페이지·모바일 하단 바·`DataStatusBanner` 안정성 UI) → Task 4/5; §8(검증 계획) → Task 1–7.
- **Type consistency:** `InitialSsrState`, `RouteMatch`, `ToolKey`, `AiModelProfile`, `GenRankDiscoverySet`, `WeeklyMover`, `FetchStatus`, `PageMeta`, `renderApp`, `createOgRenderer` names match across every task.
- **Review Focus coverage:** All 5 failure modes are explicitly pinned in Task 1, 2, 3, 4, 6 test steps.
- **Proportion:** Signatures, assertions, and decisions only — no full implementation transcripts.
