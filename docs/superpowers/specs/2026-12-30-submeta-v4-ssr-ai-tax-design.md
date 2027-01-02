# 구독메타 (SubMeta) v4.0 설계 문서
## AI 추천세 실측 · Express SSR · 개별 SEO URL · 동적 OG PNG

- **작성일:** 2026-12-30
- **대상 브랜치:** `main`
- **상태:** 승인 대기 (본 문서 승인 전까지 제품 코드 수정·패키지 설치·구현 플랜 작성 금지)

---

## 1. 목적 및 배경 (Intent & Why)

외부 AI 심사 평가에서 구독메타는 총 **29.2 / 80점**을 받았습니다. 감점 요인(~50.8점)은 두 갈래로 압축됩니다.

1. **구조·노출 결손 (~25~30점 손실):** 첫 HTML([`index.html`](file:///home/antigravity/ldk0723/submeta/index.html))이 `<div id="root"></div>`뿐인 SPA 구조여서 검색엔진과 첫 HTML 크롤러가 제목 한 줄만 읽고 본문·실데이터·링크를 전혀 보지 못했습니다. 또한 브랜드·카테고리·질문별 개별 주소와 페이지별 메타·`og:image`, API 오류·지연·빈 결과 UI가 빠져 있었습니다.
2. **첫 화면과 데이터 주인공 결손 (~20점 손실):** [`data/snapshot.json`](file:///home/antigravity/ldk0723/submeta/data/snapshot.json)에 이미 강력한 GenRank 실측 발견이 있었지만 닫힌 서랍([`GenRankProofDrawer.tsx`](file:///home/antigravity/ldk0723/submeta/src/components/GenRankProofDrawer.tsx)) 안에 숨겨져 있었고, [`optimizer.ts`](file:///home/antigravity/ldk0723/submeta/src/engine/optimizer.ts)의 `AI_RANK1_BY_CATEGORY`가 하드코딩돼 있었습니다. 첫 화면도 7장 가로 포스터 갤러리([`HorizontalGallery.tsx`](file:///home/antigravity/ldk0723/submeta/src/components/HorizontalGallery.tsx))여서 구체적 사용자·순간과 한 줄 정의, 즉시 진단 흐름이 보이지 않았습니다.

### 1.1 항목별 감점 진단 및 개선 전략

| 평가 항목 | 기존 점수 | 핵심 감점 사유 | v4.0 개선 전략 |
| --- | ---: | --- | --- |
| 독창성 | 5.8 / 10 | 가격 비교 도구와 차별되는 놀라움이 첫 화면에 드러나지 않음 | GenRank 실측 **'AI 추천세'**와 **6개 AI 모델별 한국 구독 편차(최대 75%p)**를 첫 화면 주인공으로 전면 배치 |
| 데이터의 새 쓰임 | 3.7 / 10 | 핵심 결과가 요금 원장 중심이고, 근거가 있는 새 발견이 화면에 없음 | `AI_RANK1_BY_CATEGORY` 하드코딩 제거, `/rankings`·`/matrix`·`/graph`·`/citations`·`/questions/{slug}/results`로 4대 실측 발견 및 모델별 조합을 동적 계산해 첫 HTML에 근거 링크와 함께 직접 노출 |
| 사용자와 문제 | 0.7 / 10 | 특정 이용자·이용 순간·한 줄 설명·즉시 실행 흐름·재방문 이유가 드러나지 않음 | 구체적 사용자·순간·한 줄 정의를 히어로에 명시하고, 설명 없이 바로 조작하는 2단 진단+영수증 워크스페이스와 주간 순위 변동·D-7 만료·`.ics` 재방문 고리 제공 |
| 핵심 기능 | 5.8 / 10 | 첫 화면에서 실데이터 결과와 결과→행동 흐름이 보이지 않음 | 첫 HTML부터 GenRank 실데이터 기반 AI 추천세·최적 공식 경로·1클릭 스왑·해지→가입 체크리스트·`.ics` 일정 저장까지 한 흐름으로 렌더 |
| 디자인과 만듦새 | 3.7 / 10 | 모바일 완성도와 고유 정보 위계가 화면에서 검증되지 않음 | 한지·먹·주홍 에디토리얼 체계 유지, 유리 상자(`gogung-glass-card`, `backdrop-blur`) 제거, 모바일 하단 고정 요약 바(`lg:hidden fixed bottom-0`)·44px+ 터치 타깃·가로 넘침 0px |
| 검색 노출 | 0 / 10 | 빈 첫 HTML, 공유 이미지 부재, 개별 주소 부재 | 전 라우트 Express SSR, 페이지별 `title`/`description`/`canonical`/`og:*`/`JSON-LD`, 동적 `1200×630` PNG OG 이미지(`/og.png`, `/og/:kind/:slug.png`), `robots.txt`, `sitemap.xml`(69 URL) |
| GenRank.com 연결 | 2.5 / 10 | 세부 페이지 딥링크와 측정 주 표시가 첫 HTML에서 확인되지 않음 | 모든 데이터 블록 옆에 `측정 주: {weekStart} (GenRank v{methodologyVersion})` 표기 및 `/ko-kr/c/{key}`, `/ko-kr/e/{slug}`, `/ko-kr/q/{slug}` 원문 링크 상시 노출 |
| 안정성 | 7.0 / 10 | API 지연·오류·빈 결과를 사용자에게 알리는 화면 처리 부재 | 800ms 초과 지연 로딩 안내(`role="status"`), API 실패/폴백 경고(`role="alert"` + `[다시 시도]`), 0개 선택·스왑/예산 0건·404 복구 UI 완비 |

### 1.2 구체적 사용자와 여는 순간

> **대상 사용자:** 매달 카드 명세서에서 구독료만 6~7만 원이 빠져나간 것을 보고, AI에게 *"구독료 줄이는 법"*을 물어본 직후 **실제 결제 수단을 바꾸기 전 3분 동안 *"AI가 추천한 1위 조합이 진짜 최선인지"* 검증하려는 한국 직장인·자취생**.

### 1.3 첫 화면 한 줄 정의

> **AI가 추천한 구독을 그대로 결제할 때 매달 더 내는 'AI 추천세'를 GenRank 주간 데이터로 실측하고, 10초 만에 한국 공식 최저 결합 경로와 해지·가입 일정을 뽑아주는 도구**

### 1.4 다시 찾아올 이유

1. **주간 GenRank 순위 변동 알림:** 매주 갱신되는 `week_start` 기준 전주 대비 변동(`Spotify #2→#1`, `Claude #3→#2`, `리디셀렉트 #4→#3`, `쿠팡 와우 #1→#3` 등)을 상단 알림과 각 브랜드/분야 페이지에 표시합니다.
2. **만료 임박(`D-7`) 프로모션 가드:** 공정위 요금유지 종료 예정일 등 만료 임박 오퍼를 `D-N` 배지로 경고하고 만료된 오퍼는 최적화에서 자동 제외합니다.
3. **결제 점검 `.ics` 캘린더 & 조합 저장:** 해지·갱신일 알림을 캘린더로 내려받고, `localStorage`에 저장된 내 조합 또는 공유 URL(`?b=...`)로 다음 달/다음 주에 재진단합니다.

---

## 2. 목표 · 비목표 · 금지 사항 · 제약 조건

### 2.1 목표 (Goals)

- **전 라우트 Express SSR + 하이드레이션:** 서버가 모든 공개 경로에서 완성된 HTML(`renderToString`)과 초기 직렬화 상태를 내려주고, 클라이언트가 `hydrateRoot`로 이어받습니다(하이드레이션 불일치 경고 0건).
- **고유 SEO URL 및 공유 메타:** `/`, `/categories`, `/categories/:key`, `/brands`, `/brands/:id`, `/questions`, `/questions/:slug`, `/tools/budget`, `/tools/benefits`, `/tools/split` 전 경로에 페이지별 `title`, `meta description`, `canonical`, `og:*`, `twitter:card`, `JSON-LD`를 부여하고 `robots.txt`, `sitemap.xml`, 동적 `1200×630` PNG OG 이미지(`/og.png`, `/og/:kind/:slug.png`)를 제공합니다.
- **GenRank 실데이터 주인공화:** `AI_RANK1_BY_CATEGORY` 하드코딩을 제거하고 `/rankings`·`/matrix`·`/graph`·`/citations`·`/questions/{slug}/results`에서 AI 추천세, 6개 AI 모델별 1위 조합, 4대 실측 발견, 주간 순위 변동을 모두 동적으로 계산합니다.
- **출처·측정 주 투명성:** 모든 데이터 섹션 옆에 `측정 주: {weekStart} (GenRank v{methodologyVersion})`와 해당 GenRank.com 원문 페이지 링크(`/ko-kr/c/{key}`, `/ko-kr/e/{slug}`, `/ko-kr/q/{slug}`)를 상시 노출합니다.
- **안정성 UX 완비:** 느린 응답(800ms 이상), API 실패·캐시 폴백(`role="alert"` + `[다시 시도]`), 수동 갱신, 빈 선택·스왑 0건·예산 미달·404 복구 화면을 모두 제공합니다.
- **모바일 완성도:** `375px~430px` 뷰포트에서 단일 컬럼 자연 스크롤, 가로 넘침 0px, 주요 조작 터치 타깃 `≥ 44px`, 하단 고정 요약 바(`lg:hidden fixed bottom-0`)를 구현합니다.

### 2.2 비목표 (Non-Goals)

- 회원가입·로그인·외부 데이터베이스(Firestore/SQL) 추가(무상태 + `localStorage` + URL 쿼리 유지).
- 비공식 계정공유 중개 사이트(`pickle.plus`, `linkid.pw`, `buts.co.kr`, `gamsgo.com`) 추천 또는 최저가 반영.
- Next.js / React Router v7 등 외부 풀스택 프레임워크로의 전면 이관.
- [`data/catalog.json`](file:///home/antigravity/ldk0723/submeta/data/catalog.json) 요금 원장 데이터의 대규모 개편.

### 2.3 금지 사항 (Anti-Goals)

- **흔한 AI 디자인 금지:** 보라색/파란색 그라데이션, 이모지 아이콘, 한쪽에 색 띠를 두른 카드, 비슷비슷한 카드·숫자 상자의 균일 격자, 빛나는 유리 상자(`gogung-glass-card` 및 `backdrop-blur` 글래스모피즘 효과) 금지.
- **빈말·예시 문구 금지:** `"AI 기반"`, `"한눈에"`, `"인사이트"`, `"스마트한"`, 내용 없는 빈 칸, 플레이스홀더 예시 문구 사용 금지.
- **보안·재배포 금지:** `GENRANK_API_KEY`가 클라이언트 번들, SSR 초기 상태 JSON, API 응답, 로그에 노출되는 것 금지(오직 `server/genrank.ts`에서만 읽음). `data/snapshot.json` 및 화면에 AI 답변 `response_text` 전문 재배포 금지(100자 이내 발췌만 허용).
- **기술 스택 노출 금지:** UI 문구에 `React`, `Vite`, `Express`, `Tailwind`, `SSR`, `Cloud Run`, `GitHub Raw` 같은 개발/인프라 용어 노출 금지.

### 2.4 제약 조건 (Constraints)

- **기존 검증 자산 보존:** 기존 테스트(`tests/*.test.ts`), 카탈로그 무결성 파이프라인(`npm run check-catalog -- --offline-audit`), SWR 캐시(`server/genrank.ts`, `server/catalogStore.ts`, `server/fx.ts`), `/api/ics`, `/api/diagnose`의 동작과 계약을 깨지 않습니다.
- **CI 호환:** `.github/workflows/ci.yml`은 `bun install --frozen-lockfile` → 카탈로그 감사 → `npx vitest run` → `npm run build` 순서로 실행되므로 신규 런타임 패키지 추가 시 `bun.lock`을 반드시 함께 갱신합니다.
- **응답 속도 & 보안:** SSR은 이미 메모리에 적재된 스냅샷/카탈로그/환율을 사용해 외부 네트워크 호출 없이 즉시 응답하며, 초기 상태 JSON 직렬화 시 `<`, `>`, `&`, `\u2028`, `\u2029`를 안전하게 이스케이프합니다.
- **접근성 & 모션:** WCAG AA 대비율 `≥ 4.5:1`, `prefers-reduced-motion: reduce` 존중, 키보드 포커스 링 유지.

---

## 3. 검토한 접근법 & 최종 선택

### 3.1 첫 화면(`/`) 제품 방향

| 구분 | 설명 | 장점 | 트레이드오프 |
| --- | --- | --- | --- |
| **안 A (채택)** | 첫 화면을 **'AI 추천세 실측 + 바로 쓰는 2단 진단·영수증 + 4대 실측 발견'**으로 전면 개편. 나머지 도구(예산·숨은혜택·1/N 정산)와 브랜드/분야/질문 도감은 상단 내비게이션과 개별 URL로 연결. | 열자마자 구체적 문제, GenRank 실데이터 발견, 즉시 계산, 행동(해지→가입·`.ics`·공유)이 한 화면에 보이며 독창성·데이터의 새 쓰임·사용자·핵심 기능·모바일 점수를 가장 크게 개선. | 기존 7장 가로 갤러리([`HorizontalGallery.tsx`](file:///home/antigravity/ldk0723/submeta/src/components/HorizontalGallery.tsx)) 첫 화면 컨셉을 내려놓음. |
| **안 B (기각)** | 7장 가로 갤러리 첫 화면 유지 + 상단에 한 줄 소개·AI 사각지대 요약 배너만 추가. | 기존 포스터 비주얼 정체성 유지. | 카드를 눌러 방에 들어가야 쓸 수 있어 "설명 없이 첫 화면에서 바로 쓰고 결과를 얻는다"와 모바일 완성도에서 계속 불리. |

### 3.2 기술 구축 방식

| 구분 | 설명 | 장점 | 트레이드오프 |
| --- | --- | --- | --- |
| **방식 1 (채택)** | 기존 **Express 5 + Vite 6 + React 19** 스택 그대로 `src/entry-server.tsx`(`vite build --ssr`) SSR + 경량 공용 라우터(`src/router.ts`) + `@resvg/resvg-js` 동적 OG PNG 추가. | 기존 엔진·SWR 캐시·API·테스트·CI 파이프라인을 회귀 위험 없이 그대로 확장 가능. 라우트 패턴이 단순해 경량 라우터로 충분. | 파일 기반 라우팅·메타 병합 대신 `src/router.ts`와 `server/seo.ts`를 직접 유지보수. |
| **방식 2 (기각)** | Next.js(App Router) 또는 React Router v7으로 프레임워크 전면 이관. | 파일 기반 SSR과 내장 OG 이미지 생성기 활용 가능. | 기존 `server/genrank.ts`, `server/catalogStore.ts`, `/api/ics`, 테스트, 빌드/배포 설정을 전부 재작성해야 해 범위와 회귀 위험이 과도. |

---

## 4. GenRank 실데이터 중심 엔진 설계

신규 모듈 `src/engine/aiTax.ts`를 추가하고 [`src/engine/optimizer.ts`](file:///home/antigravity/ldk0723/submeta/src/engine/optimizer.ts)를 확장합니다.

### 4.1 GenRank.com 정식 딥링크 헬퍼 (`src/engine/aiTax.ts`)

| 대상 | URL 생성 규칙 |
| --- | --- |
| 카테고리 | `https://www.genrank.com/ko-kr/c/${categoryKey}` |
| 브랜드(엔티티) | `https://www.genrank.com/ko-kr/e/${encodeURIComponent(genrankSlug)}` *(주의: `/ko-kr/b/...`가 아니라 `data/snapshot.json` 인용 URL에서 실측 확인된 `/ko-kr/e/...` 경로 사용)* |
| 질문 | `https://www.genrank.com/ko-kr/q/${encodeURIComponent(questionSlug)}` |

> *(설계자 확인)* `data/snapshot.json`의 `genrank.com` 인용 URL(`.../ko-kr/e/리디셀렉트`, `.../ko-kr/e/컬리멤버스`, `.../ko-kr/c/software-entertainment-videostreaming`)에서 실제 엔티티 경로는 `/ko-kr/e/`임을 확인했습니다. 모든 브랜드 딥링크는 `genrankEntityUrl(brand.genrankSlug)` 헬퍼로 통일합니다.

### 4.2 동적 AI 1위 기준표 & `optimizeBundle` 확장

- `getDynamicAiRank1ByCategory(snapshot, catalog)`: `snapshot.categories`의 `rankings`를 `rank` 오름차순으로 순회해 각 `uiCategory`(`ott`, `music`, `reading`, `ai`, `membership`)에 매칭되는 카탈로그 최상위 브랜드 ID를 반환합니다.
- `optimizeBundle(rawBrandIds, constraints, catalogOrOffers = DEFAULT_CATALOG, snapshot?)`:
  - 4번째 선택 인자 `snapshot?: SnapshotData | null`을 추가하고, 기존 하드코딩 상수 `AI_RANK1_BY_CATEGORY`를 완전히 삭제합니다.
  - `snapshot`이 전달되면 `getDynamicAiRank1ByCategory(snapshot, catalog)` 결과로 `aiRank1TotalKrw`를 산출합니다.
  - *(설계자 결정)* `snapshot`이 생략되거나 `null`일 때는 임의의 카탈로그 첫 번째 브랜드(`youtube-premium` 등 오판 유발)가 아니라 **`directTotalKrw`를 그대로 `aiRank1TotalKrw` 폴백으로 사용**합니다(`savingsVsAiRank1Krw = savingsVsDirectKrw`). 기존 `tests/` 파일에는 `optimizeBundle`의 `aiRank1TotalKrw` 단언이 없음을 확인했으며, 신규 테스트는 항상 `snapshot`을 명시적으로 전달합니다.

### 4.3 `computeAiModelProfiles(snapshot, constraints, catalog)`

종합 1위 프로필(`id: 'consensus'`)과 `/matrix`의 6개 AI 모델 프로필을 반환합니다.

- 대상 6개 모델(`snapshot.categories['software-ai-assistants'].matrix.surfaces`):
  1. `openai/gpt-6-luna` (표시명: `GPT`)
  2. `anthropic/claude-haiku-5.5` (표시명: `Claude`)
  3. `google/gemini-3.5-flash-lite` (표시명: `Gemini`)
  4. `serpapi/google-ai-overview` (표시명: `Google AI 요약`)
  5. `serpapi/naver-ai-overview` (표시명: `네이버 AI 요약`)
  6. `serpapi/naver-ai-mode` (표시명: `네이버 AI 모드`)
  *(미등록 surface ID가 향후 API에서 들어오면 ID에서 벤더/모델명을 안전하게 파싱해 표시합니다.)*
- 각 모델의 4분야(`ai`, `ott`, `music`, `reading`) 대표 브랜드 선정 규칙: 해당 카테고리 `matrix.rows` 중 카탈로그에 매칭되는 브랜드 가운데 그 모델의 `mentions`가 가장 높은 브랜드(동률 시 `rank` 오름차순).
- 프로필별 산출 필드:
  - `id`, `label`, `modelId`, `picks` (분야별 브랜드 ID·이름·순위·`mentions`/`trials`·직구독가·iOS 인앱가)
  - `directTotalKrw` (웹 직구독 합계)
  - `iosTotalKrw` (iOS 인앱가 존재 시 합산, 없으면 웹가)
  - `optimalResult` (`optimizeBundle(brandIds, constraints, catalog, snapshot)`)
  - `topSwap` (`findSwapSuggestions(brandIds, constraints, snapshot, catalog)[0] ?? null`)
  - `afterSwapTotalKrw` (`topSwap` 적용 시 최저가)
  - `monthlyAiTaxKrw` (`directTotalKrw - optimalResult.optimalTotalKrw`)
  - `monthlyAiTaxWithSwapKrw` (`directTotalKrw - afterSwapTotalKrw`)
  - `annualAiTaxWithSwapKrw` (`monthlyAiTaxWithSwapKrw * 12`)

*(`2026-12-27` 스냅샷·`fxRate=1450` 기준 검증 예시: 종합 1위 `ChatGPT + 넷플릭스 + Spotify + 밀리의 서재` = 직구독 월 **69,200원** / iOS **73,300원** → 공식 결합 **54,600원**(-14,600원/월, -21%) → 1위 스왑 `ChatGPT → Google Gemini`(동반언급 82건 · 6/6 모델 합의) 적용 **42,500원**(-26,700원/월, 연 **320,400원** 절약).)*

### 4.4 `extractGenRankDiscoveries(snapshot, constraints, catalog)`

모든 수치는 하드코딩 없이 `snapshot` + `catalog`에서 실시간 계산합니다.

1. **AI 추천세 실측:** 종합 1위 4분야 조합의 직구독·iOS·공식 결합·1위 스왑 적용 총액과 월/연 절약액 + 근거 카테고리/엔티티 딥링크.
2. **공식 할인 사각지대:** `services-subscription`을 제외한 4개 콘텐츠·AI 카테고리에서 `q.audit`이 있는 응답 전체(현재 **48건**) 중 공식 결합 경유 언급 건수·비율(현재 **3건, 6.3%**), 멤버십 포함 전체 감사 응답(현재 **60건**) 중 공식 경유(25%)·가격 언급(58%)·iOS 인앱 수수료 경고(10%) + 해당 질문 `/ko-kr/q/{slug}` 링크.
3. **공식 허브 0건 vs 비공식 공유 3건:** `globalAudit.hubInMembershipTop25`(현재 **0건**)와 `globalAudit.unofficialCitationCount`(현재 **3건**, `pickle.plus`) + 근거 카테고리(`/ko-kr/c/services-subscription`, `/ko-kr/c/software-entertainment-videostreaming`) 링크.
4. **AI 모델 간 한국 구독 편차 상위 3종:** 카탈로그 매칭 브랜드별 6개 모델 `mentions / trials` 비율의 `(최대 − 최소)` 격차 상위 3개 브랜드(현재 **지니뮤직 75%p**, **FLO 71%p**, **Wavve 61%p**) + 최다/최소 모델 수치 + 브랜드(`/brands/:id`) 및 GenRank(`/ko-kr/e/{slug}`) 링크.

### 4.5 `extractWeeklyMovers(snapshot, catalog)`

`rankings`에서 `previous_rank !== null && previous_rank !== rank`인 카탈로그 브랜드를 `|previous_rank - rank|` 내림차순으로 추출합니다(현재 `쿠팡 와우 #1→#3`, `Spotify #2→#1`, `YouTube Music #1→#2`, `Claude #3→#2`, `Google Gemini #2→#3`, `리디셀렉트 #4→#3`).

---

## 5. 라우팅 · SSR · SEO · 동적 OG PNG 아키텍처

### 5.1 공용 라우터 (`src/router.ts`)

브라우저(`History API` + `popstate`)와 Express 서버가 동일한 경로 파서/생성기를 공유합니다.

| 경로 패턴 | 유형 | 비고 |
| --- | --- | --- |
| `/` | 메인 진단 + AI 추천세 + 4대 발견 + 영수증 | 기존 `?view=budget|benefits|split` → `/tools/{view}` **301 리다이렉트** (`?view=picker|routes|swap|receipt` → `/` **301 리다이렉트**). 공유 쿼리 `?b=...&c=...&ads=...&m=...`은 유지하며 `m`(선택한 AI 모델 ID) 파라미터 지원. |
| `/categories` | 5개 카테고리 색인 목록 | 각 분야 실측 사각지대 수치·1위·유연성 요약 |
| `/categories/:key` | 카테고리 상세(5종) | `GenRankCategoryKey` 검증, 미매칭 시 404 |
| `/brands` | 21개 브랜드 색인 목록 | 분야별 필터·AI 순위·최저 공식가·유연성 등급 표 |
| `/brands/:id` | 브랜드 상세(21종 정식 영문 ID) | 한글/GenRank 슬러그(`encodeURIComponent(genrankSlug)` 등) 요청 시 정식 `/brands/:id`로 **301 리다이렉트**. 미매칭 시 404 |
| `/questions` | 36개 실제 측정 질문 색인 목록 | 분야별 그룹, `status === 'retired'` 표시, 실측 감사 완료 배지 |
| `/questions/:slug` | 질문 상세(36종) | `decodeURIComponent` 매칭, 미매칭 시 404 |
| `/tools/budget` | 월 예산 맞춤 추천기 | 기존 `BudgetRoom` 재사용 |
| `/tools/benefits` | 숨은 혜택 역추천 | 기존 `HiddenBenefitsRoom` 재사용 |
| `/tools/split` | 합법적 1/N 공유 정산기 | 기존 `SplitRoom` 재사용 |
| 그 외 | Not Found | **HTTP 404** + 주요 경로 복구 페이지 |

*(설계자 결정)* 브랜드 URL의 정식(canonical) 슬러그는 영문 `brand.id`(예: `/brands/netflix`, `/brands/chatgpt`, `/brands/millie`)를 사용하고, GenRank의 한글 슬러그(예: `/brands/%EB%84%B7%ED%94%8C%EB%A6%AD%EC%8A%A4`, `/brands/chatgpt-2`)로 접근하면 `301` 리다이렉트해 링크 일관성과 검색 중복 방지를 동시에 확보합니다.

### 5.2 빌드 파이프라인 및 디렉터리 구조

[`package.json`](file:///home/antigravity/ldk0723/submeta/package.json) `scripts.build`:

```text
tsc --noEmit && vite build --outDir dist/client && vite build --ssr src/entry-server.tsx --outDir dist/server && esbuild server/index.ts --bundle --platform=node --format=esm --packages=external --outfile=dist-server/index.mjs
```

- `src/entry-server.tsx`: `(url, initialState) => { html, headTags, statusCode, meta }` export.
- `src/entry-client.tsx`(기존 `src/main.tsx` 대체 또는 확장): `<script id="__SUBMETA_STATE__" type="application/json">`을 파싱해 `hydrateRoot` 실행(단, 개발 서버 `npm run dev`에서 `__SUBMETA_STATE__`가 없으면 `createRoot` 폴백으로 개발 경험 유지).
- [`server/index.ts`](file:///home/antigravity/ldk0723/submeta/server/index.ts):
  - `app.set('trust proxy', 1)` 설정.
  - 정적 자산은 `dist/client`에서 `index: false` 옵션으로 서빙해 `/` 요청이 정적 빈 HTML로 빠지지 않고 반드시 SSR 핸들러를 거치게 합니다.
  - `dist/server/entry-server.js`와 `dist/client/index.html` 템플릿을 서버 초기화 시 로드(테스트 환경에서는 `createApp({ ssrRenderer })` 주입 가능하도록 DI 지원).

### 5.3 SSR HTML 템플릿 & 하이드레이션 안전 규칙

[`index.html`](file:///home/antigravity/ldk0723/submeta/index.html) 플레이스홀더:
- `<!--head-tags-->` → 서버에서 생성한 `<title>`, `meta description`, `canonical`, `og:*`, `twitter:*`, `<script type="application/ld+json">` 주입.
- `<div id="root"><!--app-html--></div>` → `renderToString` 결과 주입.
- `<!--initial-state-->` → `<script id="__SUBMETA_STATE__" type="application/json">${safeJson}</script>` 주입.

하이드레이션 불일치 방지 규칙:
- `initialState`에 `route`, `snapshot`, `catalog`, `fxRate`, `referenceDate`(KST `YYYY-MM-DD`), `editionSource`, `catalogSource`, `editionStale`, `catalogStale`, `lastRefreshedAt`, `queryState`를 모두 포함합니다.
- *(설계자 결정)* `/` 요청에 `?b=...` 쿼리가 없을 때의 기본 `selectedBrandIds`는 기존 `PRESETS[0]`(`office-ai-yt`) 대신 **`consensus` AI 1위 4분야 조합(`['chatgpt', 'netflix', 'spotify', 'millie']`, GenRank `rankings`에서 동적 산출)**으로 통일합니다. 히어로(`69,200원 → 54,600원, -14,600원/월`)와 바로 아래 진단 워크스페이스·영수증·모바일 고정 바의 수치가 첫 HTML에서 완전히 일치하게 하기 위함이며, 기존 3종 프리셋 버튼은 그대로 유지합니다. `?b=...` 쿼리가 있으면 SSR·클라이언트 모두 쿼리를 최우선으로 사용합니다.
- 서버·클라이언트 초기 렌더에서는 절대 `Date.now()`, `window`, `localStorage`를 직접 읽지 않습니다.
- `localStorage` 복원(`saved-combo`, `checked-steps`, `owned-cards`, `last-ranks`)은 마운트 이후 `useEffect` 안에서만 수행합니다.
- `safeJson`은 `<` → `\u003c`, `>` → `\u003e`, `&` → `\u0026`, `U+2028` → `\\u2028`, `U+2029` → `\\u2029`로 치환해 XSS 및 파싱 오류를 차단합니다.
- `initialState`에는 오직 공개 데이터만 담고 환경 변수나 `GENRANK_API_KEY`는 절대 포함하지 않습니다.

### 5.4 SEO 엔드포인트 및 메타 생성 (`server/seo.ts`)

- **Origin 해석 규칙:** `process.env.PUBLIC_ORIGIN`(있을 때 후행 `/` 제거) → `X-Forwarded-Proto`+`Host`(또는 `req.protocol`+`req.get('host')`) 순으로 해석합니다.
- **`GET /robots.txt`:** `User-agent: *`, `Allow: /`, `Disallow: /api/`, `Sitemap: ${origin}/sitemap.xml`.
- **`GET /sitemap.xml`:** 정식 URL **69개**(`/`, `/categories`, `/categories/:key`×5, `/brands`, `/brands/:id`×21, `/questions`, `/questions/:slug`×36, `/tools/budget`, `/tools/benefits`, `/tools/split`) 출력. `lastmod`는 `snapshot.weekStart`.
- **페이지별 메타 & JSON-LD:**
  - `/`: `WebApplication` JSON-LD, 동적 AI 추천세 수치를 포함한 `title`·`description`, `/og.png`
  - `/categories/:key`: `CollectionPage` + `BreadcrumbList`, 분야명·문항 수·공식 언급률 포함 `description`, `/og/category/${key}.png`
  - `/brands/:id`: `Product` 또는 `SoftwareApplication` + `BreadcrumbList`, AI 순위·모델 합의·정가 대비 공식 최저가·절약액 포함, `/og/brand/${id}.png`
  - `/questions/:slug`: `QAPage` 또는 `WebPage` + `BreadcrumbList`, 질문 원문과 실측 감사 수치 포함, `/og/question/${encodeURIComponent(slug)}.png`
  - `/tools/*`: `WebApplication` + `BreadcrumbList`, `/og/tool/${tool}.png`
  - `404`: `<meta name="robots" content="noindex" />`
- *검색엔진 색인 대상 모든 정상 페이지에는 `noindex`를 절대 넣지 않습니다.*

### 5.5 동적 OG PNG 생성 (`server/og.ts`)

- **경로:** `GET /og.png`, `GET /og/:kind/:slug.png` (`kind`: `brand` | `category` | `question` | `tool`; 미매칭 시 `404`).
- **렌더링 엔진:** `@resvg/resvg-js`로 `1200×630` SVG를 PNG 버퍼로 변환.
- **한글 폰트 처리:** `server/assets/`에 경량 **SIL OFL 한글 서브셋 폰트**(`.ttf`/`.otf`, 목표 용량 ~500KB 이하)를 번들해 어떤 배포 컨테이너에서도 한글이 깨지지 않게 합니다. *(설계자 결정)* 리포지토리 내 폰트 파일이 없는 경우 빌드/런타임 폴백으로 시스템 설치 Noto CJK 폰트 경로(`/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc` 등)를 탐지합니다.
- **디자인:** 한지(`#EFECE7`) 배경, 영수증 종이 프레임(`#F7F3EC`), 먹(`#191715`) 헤드라인, 주홍(`#C43A24`) 도장 수치(절약액/사각지대 비율), 청록(`#146B4A`) 공식 최저가, 하단 `출처: GenRank.com · 측정 주 {weekStart}`.
- **캐싱:** 서버 메모리 LRU 캐시(최대 100개, 키 `${kind}:${slug}:${weekStart}:${fxRateBucket}`), 응답 헤더 `Content-Type: image/png`, `Cache-Control: public, max-age=3600`.
- **보안:** SVG에 주입하는 모든 외부/사용자 문자열을 XML 이스케이프합니다.

---

## 6. 화면 구성 · 디자인 · 모바일 · 안정성 UI 사양

### 6.1 시각 체계 (한지 · 먹 · 주홍 에디토리얼)

- **색상 토큰 유지:** 한지 `#EFECE7`, 영수증 종이 `#F7F3EC`, 먹 `#191715`, 보조 먹 `#59534B`, 경계 `#DCD5C9`, 주홍 도장 `#C43A24`(보조 배경 `#FAEAE7`), 청록 절약 `#146B4A`(보조 배경 `#E6F3ED`), 경고 호박 `#9A5200`(보조 배경 `#FDF2E0`).
- **타이포그래피:** `Noto Serif KR`(헤드라인), `Pretendard Variable`(본문), `Space Grotesk`(금액 디스플레이), `JetBrains Mono`(측정 주·번호 라벨), 금액·비율 전면 `tabular-nums`.
- **제거할 스타일:** [`src/styles/theme.css`](file:///home/antigravity/ldk0723/submeta/src/styles/theme.css) 및 컴포넌트의 유리 상자(`gogung-glass-card`, 과도한 `backdrop-blur`), 빛나는 테두리 그라데이션, 한쪽 색 띠 카드, 균일한 숫자 카드 격자를 제거하고, **종이 면(`#F7F3EC`/`#FFFFFF`) + 단단한 먹/한지 선(`1px solid #DCD5C9`, `border-t-2 border-[#191715]`) + 여백**으로 위계를 만듭니다.
- **이모지·빈말 금지:** UI 아이콘으로 이모지 대신 텍스트 기호(`↑`, `→`, `↗`, `×`, `✓`) 또는 최소 단색 SVG를 사용하고, 모든 문구를 구체적 사실·수치로 작성합니다.

### 6.2 메인 페이지(`/`) 섹션 순서

1. **상단 헤더 (`SiteHeader`):**
   - 좌: `구독메타` 로고 (`<a href="/">`)
   - 중앙(데스크톱): `진단`(`/`) · `분야`(`/categories`) · `브랜드`(`/brands`) · `질문`(`/questions`) · `예산`(`/tools/budget`) · `혜택`(`/tools/benefits`) · `정산`(`/tools/split`) — 모두 실제 `<a>` 링크(SPA 내부 이동 가로채기 + 새로고침/크롤링 지원)
   - 우: `측정 주 {weekStart}` 배지(클릭 시 `[data-proof]` 근거 영역 스크롤 또는 새로고침 상태 표시) + 모바일 햄버거 메뉴
2. **API 상태 & 주간 순위 변동 바 (`DataStatusBanner`):**
   - 느린 응답(800ms 초과) 시 `role="status"` 로딩 안내
   - `/api/edition` 또는 `/api/catalog` 오류/캐시 폴백 시 `role="alert"` 배너 + `[다시 시도]` 버튼 + 수동 최신화 버튼
   - 주간 순위 변동 요약 링크(`Spotify #2→#1`, `Claude #3→#2`, `쿠팡 와우 #1→#3` 등, 각 `/brands/:id`로 연결)
3. **1면 AI 추천세 히어로 (`AiTaxHero`):**
   - 구체적 상황 줄: *"월말 카드 명세서 보고 AI에게 구독료 줄이는 법을 물어본 직후, 결제 바꾸기 전 3분 검증"*
   - 한 줄 정의 `<h1>`
   - **AI 모델 스위처:** `[종합 1위]` · `[GPT]` · `[Claude]` · `[Gemini]` · `[Google AI 요약]` · `[네이버 AI 요약]` · `[네이버 AI 모드]` — 선택 시 아래 비교 수치와 진단 조합 선택 버튼(`이 조합으로 내 구독 진단하기`)이 즉시 전환됨
   - **3단계 금액 비교 띠:** ① AI 1위 직구독 정가(`iOS 인앱가` 병기) → ② 공식 결합 경로 최저가(`-원, -%`) → ③ 동반언급 1위 스왑 적용가(`-원, -%`, 연 절약액)
   - 출처/측정 주 한 줄: `출처: GenRank.com · 측정 주 {weekStart} (v{methodologyVersion}) · 요금 확인 {catalogCheckedAt} · 1$≈{fxRate}원` + 해당 카테고리/엔티티 딥링크
4. **2단 바로 쓰는 진단 워크스페이스 (`#diagnostic-workspace`):**
   - 데스크톱 `lg:grid-cols-[minmax(0,1fr)_390px]`, 모바일 단일 컬럼
   - **좌측:**
     - `SubscriptionPicker` (프리셋 3종 + 21개 브랜드 선택 + 통신사/광고/약정/연간/대학생/보유 멤버십/U+ VIP 조건). 각 브랜드 선택 칩/행에 `/brands/:id` 상세 링크 연결.
     - `RouteAndSwapPanel` (`mode="both"`): `02 최적 공식 경로`(공식 가입 링크·D-7 만료 배지·요금 확인일) + `03 1클릭 동급 스왑`(동반언급 건수·6모델 지지 수·적용/되돌리기 버튼·스왑 없음 빈 상태 안내).
   - **우측 (`lg:sticky lg:top-20`):**
     - `ReceiptSidebar`: 3단 절약 영수증(AI 1위 정가 / 내 선택 직구독 / 공식 최적가), 주홍 도장 절약액, 해지→가입→확인 체크리스트, `[.ics 캘린더 저장]`, `[PNG 저장]`, `[SVG 저장]`, `[링크 복사]`, `[브라우저 저장]`, `[가격 10초 제보 ↗]`, 2차 절감 팁(iOS 웹 전환·알뜰폰·카드 가이드).
   - **모바일 하단 고정 요약 바 (`lg:hidden fixed inset-x-0 bottom-0`):** `최적 월 {optimalTotalKrw}원 (-{savingsVsDirectKrw}원)` + `[영수증·일정 보기 ↑]`(클릭 시 `#receipt-panel`로 부드러운 스크롤). 본문 하단에 바 높이만큼 `pb-20` 여백 확보.
5. **GenRank 실측 4대 발견 (`#genrank-discoveries` — 첫 HTML에 닫히지 않고 직접 렌더):**
   - 1) AI 추천세 실측 비교 (종합 및 6모델 요약 표)
   - 2) 공식 할인 사각지대 (`48건 중 3건, 6.3%` + 전체 `60건 중 25%`·가격 언급 `58%`·iOS 경고 `10%` + 실제 질문 링크 `/questions/:slug` 및 `/ko-kr/q/{slug}`)
   - 3) 공식 허브 TOP 25 `0건` vs 비공식 공유 `pickle.plus` 인용 `3건` (+ `/ko-kr/c/services-subscription`, `/ko-kr/c/software-entertainment-videostreaming`)
   - 4) AI 모델 간 한국 구독 언급 격차 상위 3종(지니뮤직 `75%p` · FLO `71%p` · Wavve `61%p`, 모델별 막대 비교 + `/brands/:id`·`/ko-kr/e/{slug}`)
6. **도감 색인 & 보조 도구 안내:**
   - 5개 카테고리(`/categories/:key`), 주요 브랜드(`/brands/:id`), 실측 감사 완료 대표 질문(`/questions/:slug`), 보조 도구 3종(`/tools/budget`, `/tools/benefits`, `/tools/split`)으로 이어지는 내부 `<a>` 링크 목록(검색 크롤링 및 사용자 탐색용).
7. **푸터 (`SiteFooter`):**
   - `출처: GenRank.com ({weekStart} · v{methodologyVersion})`, 요금 확인 기준일, 면책 문구, 핵심 카테고리 GenRank 원문 링크.

### 6.3 개별 페이지 구성

- **`/categories` & `/categories/:key` (`CategoriesPage`, `CategoryDetailPage`):**
  - 카테고리 소개, 측정 주, GenRank `/ko-kr/c/{key}` 원문 링크, 주간 순위표(브랜드별 `/brands/:id` 링크 + `/ko-kr/e/{slug}` 링크), 구독 유연성 등급(S~D) 및 역전 추천 배너, `/graph` 동반언급 요약, `/matrix` 6모델 지지 요약, `/citations` 상위 인용 도메인(비공식 도메인 경고 포함), 소속 전체 질문 목록(`/questions/:slug` 링크).
- **`/brands` & `/brands/:id` (`BrandsPage`, `BrandDetailPage`):**
  - 브랜드 기본 정보(웹 직구독가·USD 환산가·iOS 인앱가 수수료 차액), GenRank 주간 순위·전주 대비 변동·점수 + `/ko-kr/e/{slug}` & `/ko-kr/c/{key}` 원문 링크, 6개 AI 모델별 `mentions/trials` 지지 막대, **통신사별(알뜰폰/SKT/KT/LGU) 공식 최저 결제 경로 비교 표**, 동반언급 동급 스왑 대안, 공식 해지/가입 링크, `[내 영수증에 담아 진단하기]`(`/?b={id}` 이동).
- **`/questions` & `/questions/:slug` (`QuestionsPage`, `QuestionDetailPage`):**
  - 질문 원문, 측정 주, 상태(`활성`/`종료`), GenRank `/ko-kr/q/{slug}` 원문 링크, 실측 감사 배지(공식 경유 언급률·가격 언급률·인앱 수수료 경고율·비공식 도메인 적중·100자 이내 응답 발췌), 소속 카테고리 인기 브랜드 및 공식 최저가 요약(`/brands/:id` 연결), `[이 카테고리 구독 비교하기]` 버튼.
- **`/tools/budget`, `/tools/benefits`, `/tools/split`:**
  - 기존 `BudgetRoom`, `HiddenBenefitsRoom`, `SplitRoom` 컴포넌트를 재사용하고, 상단에 측정 주·GenRank 출처 링크·`<h1>` 한 줄 설명·진단 화면 복귀 링크를 추가합니다. 각 도구의 조합 적용/브랜드 담기 액션은 `/?b=...` 진단 화면으로 이동시켜 결과→행동 흐름을 유지합니다.
- **404 복구 페이지 (`NotFoundPage`):**
  - HTTP 404 상태코드 + 요청 경로가 없음을 명확히 안내 + 메인 진단(`/`), 분야(`/categories`), 브랜드(`/brands`), 질문(`/questions`) 이동 버튼.

### 6.4 안정성 상태 UI (`DataStatusBanner` + 빈 상태)

| 상태 | 트리거 조건 | 화면 표현 | 사용자 행동 |
| --- | --- | --- | --- |
| 느린 응답 | `/api/edition` 또는 `/api/catalog` 요청이 **800ms 초과** 지속 중 | 상단 상태 바(`role="status"`): *"최신 주간 데이터 확인이 지연되고 있습니다. 현재 저장된 측정 주({weekStart}) 결과를 먼저 표시 중입니다."* | 계속 사용 가능 |
| API 오류 / 폴백 | 클라이언트 요청 실패(`!res.ok`, 네트워크 오류, JSON 파싱 실패) 또는 서버가 실제 업스트림 갱신 실패 후 **`source === 'fallback'`**을 반환한 경우 | 경고 배너(`role="alert"`): 구체적 실패 사유 + 표시 중인 기준일 안내 | `[다시 시도]` 버튼(재요청 수행) |
| 저장 스냅샷 표시(정상) | 콜드스타트·일요일 KST·`GENRANK_API_KEY` 미설정으로 인한 `stale: true` + `source: 'snapshot' | 'local'` | 오류 배너를 띄우지 **않고**, 측정 주 배지 옆에 조용한 기준일 문구(`저장된 측정 주 기준`)만 표기 | 수동 새로고침 가능 |
| 선택 0개 | `selectedBrandIds.length === 0` | 경로·영수증·스왑 영역에 빈 상태 안내 | `[AI 1위 조합 채우기]` · `[직장인 프리셋]` 원클릭 복구 |
| 스왑 0건 | `swaps.length === 0` | *"현재 조건에서 동반언급 상위 5위 이내 더 저렴한 동급 대안이 없습니다."* | 조건 완화 안내 또는 브랜드 상세 이동 |
| 예산 조합 0건 | `recommendations.length === 0` | 기존 `cheapestFallback` 부족액(`+N원`) 안내 유지 | `[최소 예산으로 맞춤]` 버튼 |
| 없는 경로 | 라우터 미매칭 | HTTP 404 복구 페이지 | 주요 섹션 이동 버튼 |

*(설계자 결정)*
- 기존 [`App.tsx`](file:///home/antigravity/ldk0723/submeta/src/App.tsx)의 `.catch(() => {})` 무음 실패를 제거하고, `fetchState` 상태 기계(`idle` | `loading` | `slow` | `ready` | `error` | `fallback`)와 `[다시 시도]` 핸들러를 도입합니다.
- **정상 `stale` 구분:** [`server/genrank.ts`](file:///home/antigravity/ldk0723/submeta/server/genrank.ts)와 [`server/catalogStore.ts`](file:///home/antigravity/ldk0723/submeta/server/catalogStore.ts)는 콜드스타트·일요일 KST·키 미설정에도 `stale: true`를 반환하므로, **`role="alert"` 오류 배너는 클라이언트 fetch 오류 또는 `source === 'fallback'`일 때만 표시**합니다.
- **재요청 범위:** 외부 API 과호출 방지를 위해 서버의 6시간 TTL·30분 백오프·2.1초 간격 36콜 제한·일요일 KST 억제 정책은 그대로 유지하며, 강제 업스트림 리프레시 엔드포인트는 추가하지 않습니다. `[다시 시도]` 및 수동 새로고침 버튼은 브라우저에서 `GET /api/edition`·`GET /api/catalog`를 `cache: 'no-store'`로 재요청해 일시적 네트워크 오류 복구와 백그라운드 SWR 완료본 수신을 수행합니다.

---

## 7. 빌더에게 위임할 범위 (What's left to the builder)

다음 항목은 제품 동작과 설계 의도를 바꾸지 않는 범위에서 구현자가 결정할 수 있습니다.

- 세부 Tailwind CSS 유틸리티 클래스 배치와 간격 미세 조정(단, 6.1 금지 사항 및 가로 넘침 0px·대비율 4.5:1 준수).
- `server/assets/`에 번들할 SIL OFL 경량 한글 서브셋 폰트 선정 또는 생성 방식(용량 ~500KB 이하 권장, 출처 라이선스 명시; 불가 시 시스템 Noto CJK 폰트 자동 탐색 폴백).
- 기존 [`HorizontalGallery.tsx`](file:///home/antigravity/ldk0723/submeta/src/components/HorizontalGallery.tsx)에서 `ROOM_ORDER`·`RoomKey` 등 다른 파일이 참조하던 타입/상수 정리 방식(미사용 컴포넌트 제거 포함).
- 컴포넌트 파일 분리 단위(`src/pages/*`, `src/components/*`).
- `tests/snapshot-render.test.ts` 등 기존 테스트 중 UI 구조 변경(예: `HeroAuditHeader` prop 변경)으로 수정이 필요한 단언의 최소 갱신.
- [`README.md`](file:///home/antigravity/ldk0723/submeta/README.md) 업데이트 세부 문장(구체적 사용자·여는 순간, 신규 개별 URL 전체 목록, GenRank API 경로 표, SSR 실행/빌드 명령, 환경 변수 `PUBLIC_ORIGIN` 안내 필수 포함).

---

## 8. 검증 계획 (Verification)

구현 완료 시 아래 검증을 모두 통과해야 합니다.

1. **신규 단위 테스트 (`tests/ai-tax.test.ts`):**
   - `getDynamicAiRank1ByCategory`가 `rankings`에서 1위를 동적으로 찾는지 검증.
   - `computeAiModelProfiles`가 종합 1위 + 6개 모델 프로필과 정확한 AI 추천세·iOS 합계·스왑 절감액을 계산하는지 검증.
   - `extractGenRankDiscoveries`가 멤버십 제외 48건 공식 경유(6.3%), 전체 60건, 허브 0건, `pickle.plus` 3건, 지니뮤직·FLO·Wavve 모델 격차를 실제 `data/snapshot.json`에서 산출하는지 검증.
   - `genrankEntityUrl`이 `/ko-kr/e/...`를 생성하는지 검증.
2. **신규 SSR/SEO/OG 테스트 (`tests/ssr-seo.test.ts`):**
   - `/`, `/categories/software-ai-assistants`, `/brands/chatgpt`, `/questions/ai-assistants-best-general`, `/tools/budget` 첫 HTML 응답이 본문 텍스트, `측정 주`, GenRank 원문 링크(`/ko-kr/c/`, `/ko-kr/e/`, `/ko-kr/q/`), 페이지별 `title`/`description`/`canonical`/`og:image`/`JSON-LD`를 포함하고 `noindex`가 없으며 시크릿 키가 노출되지 않는지 검증.
   - `?view=budget` → `/tools/budget` 301, 한글 브랜드 슬러그 → `/brands/:id` 301, 미매칭 경로 404(`noindex`) 검증.
   - `/robots.txt`와 `/sitemap.xml`(69개 URL, `lastmod=weekStart`) 검증.
   - `/og.png` 및 `/og/brand/chatgpt.png` 응답이 `image/png`이며 PNG 매직바이트(`\x89PNG\r\n\x1a\n`)로 시작하는지 검증.
   - `initialState` XSS 이스케이프(`</script>` 삽입 시 무해화) 검증.
3. **기존 테스트 & 감사 & 빌드:**
   - `npm run check-catalog -- --offline-audit`
   - `npm test` (전체 통과)
   - `npm run build` (타입검사 + 클라이언트 + SSR 번들 + 서버 번들 성공)
4. **실제 브라우저 검증 (데스크톱 `1280×800`, 모바일 `390×844`):**
   - 콘솔 오류 및 React 하이드레이션 경고 0건.
   - 첫 화면에서 한 줄 정의·AI 추천세·4대 실측 발견·진단 워크스페이스·영수증·측정 주·GenRank 링크 표시 확인.
   - AI 모델 스위처·브랜드 선택·1클릭 스왑·`.ics` 다운로드·개별 URL 이동(`/brands/:id`, `/categories/:key`, `/questions/:slug`)·404 복구·API 오류 배너 상태 동작 확인.
   - 모바일 가로 넘침 0px 및 하단 고정 요약 바 가시성 확인.
