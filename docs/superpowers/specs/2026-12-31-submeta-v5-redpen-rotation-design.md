# 구독메타 (SubMeta) v5.0 설계 문서
## 빨간펜 구독 영수증 · 월간 구독 로테이션 · 교차 데이터 발견 · 모바일 완성도 개편

- **작성일:** 2026-12-31
- **대상 브랜치:** `main`
- **기준 커밋:** `62cac56` (1차 AI 심사 `57.0 / 80점`)
- **상태:** 승인 대기 (본 문서 승인 전까지 제품 코드 수정·패키지 설치·구현 플랜 작성 금지)

---

## 1. 목적 및 배경 (Intent & Why)

1차 AI 심사(심사위원 6명: Claude Haiku 5.5 `52.0`, GPT-6 Luna `53.0`, TypeSafe JEV 1.16 `54.0`, Nace.AI Drex Max v2 `55.0`, Gemini Decision 2 `56.0`, Liquid AI d1.3 Ultra `72.0`)에서 구독메타는 **57.0 / 80점**을 받았습니다. 핵심 기능(`10/10`)과 GenRank.com 연결(`10/10`), 검색 노출(`9/10`)은 최상위권이었으나 **-23.0점**이 아래 두 갈래에서 발생했습니다.

### 1.1 감점 원인 해부 (-23.0점)

| 분류 | 감점 항목 | 현재 점수 | 손실 | 확인된 원인 |
|---|---|---:|---:|---|
| **프레이밍·증거** | 독창성 | `3.1 / 10` | `-6.9` | `AiTaxHero.tsx`의 **6개 AI 모델 전환 탭**과 `GenRankDiscoveries.tsx`의 **공식 언급률 6.3% / 모델 격차 75%p**가 공모전 감점 유형(*"AI 추천·언급률 점검 리포트"*, *"AI 서비스마다 합의·편향·불일치를 견주는 화면"*)에 정면 충돌(v3 5.8점 → v4 3.1점 하락). 첫 화면이 모두에게 동일한 고정 결과라 놀라움이 약함. |
| **증거** | 안정성 | `7.0 / 10` | `-3.0` | `README.md`(13.4KB)의 실행 명령이 **100번째 줄(~8.5KB 이후)**에 있어 3명이 확인하지 못함(-1.5). 미사용 파일 `FlexibilityAuditTab.tsx`(27KB) 등 총 529KB 코드 속에 `fetchData` 오류·지연 UI(`App.tsx` 34KB)가 묻혀 3명이 근거를 찾지 못함(-1.5). |
| **증거** | 검색 노출 | `9.0 / 10` | `-1.0` | `server/seo.ts`(24KB)와 `src/router.ts`가 큰 저장소 속에 있어 각 1명이 페이지별 설정·개별 주소 동작 근거를 놓침. |
| **증거·모바일** | 디자인과 만듦새 | `5.7 / 10` | `-4.3` | `README.md`에 데스크톱·모바일 스크린샷이 없고 시연 영상(`submeta-demo-v4.srt`)에 **375px 휴대전화 시연이 전무**. `theme.css`의 `@media` 규칙이 1곳뿐이고 첫 화면에 균일 3열 숫자 카드 격자가 남아 있음. |
| **제품** | 사용자와 문제 | `5.8 / 10` | `-4.2` | 홈 첫 HTML 가시 텍스트가 **6,473자**이고 계산기가 긴 히어로 아래로 밀려 스크롤 없이 바로 쓰기 어려움. 재방문 이유(주간 변동·만료·교체 일정)가 상단에서 강하게 드러나지 않음. |
| **제품** | 데이터의 새 쓰임 | `6.4 / 10` | `-3.6` | `GenRankDiscoveries.tsx`가 하단에 묻혀 있고, 내용도 언급률·편차 감사 수치 중심이라 GenRank × 한국 요금 원장 결합으로만 알 수 있는 **경제적 발견**이 주인공이 되지 못함. |

### 1.2 v5.0 목표 점수 및 정체성 전환

- **목표 점수:** **72~77+ / 80점** (기존 만점 `핵심 기능 10/10`, `GenRank.com 연결 10/10`, `검색 노출 9~10/10` 유지)
- **정체성 전환:** *"AI 추천 언급률을 감사하는 도구"* → **"월말 카드 명세서를 넣으면 3초 만에 빨간펜으로 영수증을 깎아주고, GenRank 주간 데이터로 다음 달 갈아탈 구독 로테이션까지 짜주는 한국 공식 구독 절약 도구"**
- **구체적 사용자와 여는 순간:** 월말 카드 명세서에서 구독료 6~7만 원이 빠져나간 것을 보고 결제 수단을 바꾸기 직전 3분, 그리고 **매월 말일 다음 달 슬롯을 갈아타러 다시 여는** 한국 직장인·자취생.
- **첫 화면 한 줄 정의 (`<h1>`):**
  > **카드 명세서나 구독 목록을 넣으면 3초 만에 빨간펜으로 영수증을 깎아주고, GenRank 주간 데이터로 다음 달 갈아탈 구독 로테이션까지 짜줍니다**

---

## 2. 목표 · 비목표 · 금지 사항 · 제약 조건

### 2.1 목표 (Goals)

1. **첫 화면 즉시 실행 & 빨간펜 영수증 교정:** 첫 화면 설명을 한 줄로 압축하고 스크롤 없이 바로 **카드 결제 문자/구독 붙여넣기 + 샘플 3종 + 브랜드 칩**으로 내 영수증이 빨간펜 삭선으로 깎이는 장면을 만듭니다.
2. **3대 누수세 분해 & 개인화 진단명 공유 카드:** 절약 차액을 `결합 누락세`, `AI 1위 인기세`, `앱스토어 통행세`로 분해하고, 입력 조합마다 다른 진단명 도장(예: `앱스토어 수수료 기부형`, `OTT 동시결제 과다형`)이 찍힌 공유 영수증 SVG/PNG를 내려받게 합니다.
3. **3개월 구독 로테이션 시간표 (`src/engine/rotation.ts`):** GenRank `/graph` 동반언급 + `/rankings` 주간 순위 변동 + 네이버 디지털 슬롯 배타 제약(`naver-digital-slot`) + 유연성 + `expiresAt` 만료 가드를 엮어 **"이번 달 켤 구독 → 다음 달 갈아탈 구독"** 3개월 일정표와 3회 개별 `VEVENT`를 담은 `.ics` 캘린더를 생성합니다.
4. **교차 데이터 3대 발견 전면화 (`CrossDataDiscoveries.tsx`):** 단순 감사 수치를 대체해 `snapshot.json` × `catalog.json` 교차 계산으로만 드러나는 3가지 경제적 발견(세트 동반추천 -67~-82% 결합 절벽 · 순위 vs 한국 실체감가 1.7~4.1배 역전 · 공식 허브 0건 vs 비공식 인용 3건)을 근거 링크와 함께 비대칭 에디토리얼 레이아웃으로 노출합니다.
5. **모바일(375×812) 완성도 & 탈-AI-슬롭 디자인:** 균일 3열 KPI 카드 격자 제거, `src/styles/theme.css`에 명시적 `@media (max-width: 767px)` 규칙 추가, 모바일 빠른 점프 탭·압축 요약 바·`env(safe-area-inset-bottom)` 적용, 실제 데스크톱(`1440×900`)·모바일(`375×812`) 캡처 2종을 `docs/screenshots/`에 저장합니다.
6. **심사 친화적 코드·증거 정리:** `README.md`를 **4.5KB 이하**로 재구성(실행법 15~40번째 줄 배치, 데스크톱·모바일 캡처 상단 삽입, GenRank API 표, 핵심 근거 파일 지도), 미사용 `src/components/FlexibilityAuditTab.tsx`(27KB) 삭제, 데이터 로딩·800ms 지연·오류·폴백 로직을 `src/hooks/useEditionData.ts`로 분리. (배포 환경에 `GENRANK_API_KEY`가 설정돼 있다면 `GET /api/health`로 `source: 'live'` 갱신 여부도 함께 검증.)

### 2.2 비목표 (Non-Goals)

- 회원가입·로그인·외부 데이터베이스 추가(무상태 + `localStorage` + URL 쿼리 유지).
- 외부 LLM API 연동(카드 명세서 파서는 100% 결정론적 로컬 규칙 기반으로 즉시 동작·개인정보 서버 미전송).
- `data/catalog.json` 스키마 파괴적 변경 또는 신규 구독 카테고리 추가.
- 기존 69개 SSR URL 제거 또는 통합.
- 비공식 계정공유 중개 도메인(`pickle.plus`, `linkid.pw`, `buts.co.kr`, `gamsgo.com`) 추천 및 최저가 반영.
- 신규 런타임 npm 패키지 추가(`bun.lock` 및 CI 호환성 보존).

### 2.3 금지 사항 (Anti-Goals)

- **첫 화면(`/`)에 6개 AI 모델 비교 탭, 언급률 감사 카드, 모델 간 격차 막대 금지.** *(개별 `/categories/:key`, `/brands/:id`, `/questions/:slug` SSR 페이지는 SEO·GenRank 연결 유지를 위해 그대로 두고 상단 내비게이션 라벨만 `"질문 감사"` → `"질문·근거"`로 변경합니다.)*
- **흔한 AI 디자인 금지:** 균일 3열 숫자 카드 격자, 보라/파란 그라데이션, 이모지 아이콘, 한쪽 색 띠 카드, 글래스모피즘(`gogung-glass-card`, `backdrop-blur`), 빈말(`"AI 기반"`, `"한눈에"`, `"인사이트"`, `"스마트한"`), UI 내 기술 스택 용어(`React`, `Vite`, `Express`, `Tailwind`, `Cloud Run`, `GitHub Raw`, `SSR`).
- **보안·재배포 금지:** `GENRANK_API_KEY`를 `server/genrank.ts`(및 수동 CLI 스크립트) 외부에서 읽거나 노출하는 행위 금지. AI 답변 원문 전문 재배포 금지(100자 이내 발췌 유지).

### 2.4 제약 조건 (Constraints)

- **기존 자산 100% 보존:** 69개 SSR 경로, 301 리다이렉트(`/index.html`, `?view=...`, 한글/별칭 `/brands/:slug`), HTTP 404 복구(`noindex`), `/robots.txt`, `/sitemap.xml`, `/og.png`, `/og/:kind/:slug.png`, `/api/*` 계약, SWR 캐시, `catalog-watchdog` 파이프라인을 깨지 않습니다.
- **하이드레이션 안전:** SSR과 클라이언트 초기 렌더에서 `Date.now()`, `window`, `localStorage`를 직접 읽지 않습니다(`InitialSsrState.referenceDate` 사용).
- **테스트 보존·갱신:** `engine.test.ts`, `v3-engines.test.ts`, `catalog.test.ts`, `catalog-pipeline.test.ts`, `router.test.ts`, `server.test.ts`, `seo-og.test.ts`, `ssr-seo.test.ts`, `export.test.ts`, `ai-tax.test.ts`, `review-fixes.test.ts`는 모두 그대로 통과해야 하며, `ui-ssr-render.test.ts`와 `snapshot-render.test.ts`는 v5.0 홈 구조에 맞춰 갱신합니다. 신규 엔진(`statementParser`, `redPenDiagnosis`, `rotation`, `generateRotationIcs`, `extractCrossDataDiscoveries`, `computeWeeklyReceiptImpact`) 단위 테스트를 추가합니다.

---

## 3. 검토한 접근법 & 최종 선택 (Approaches)

| 접근안 | 전략 요약 | 예상 점수 | 트레이드오프 |
|---|---|---:|---|
| **안 A** | 빠른 증거·구조 보강 (`README.md` 축소, 데드코드 제거, 감사 표현 축소, 모바일 영상 추가) | `63~66 / 80` (+6~9) | 작업량은 작지만 독창성(-4.2)·재방문(-4.2)·새 발견(-3.3)의 제품 약점이 남아 70점 돌파가 어려움 |
| **안 B (채택)** | **첫 화면 '명세서 빨간펜 교정' + '3개월 구독 로테이션' + '교차 데이터 3대 발견' 전면화 + 안 A 전부 포함** | **`72~77+ / 80` (+15~20)** | 홈 핵심 컴포넌트(`HomePage`, `AiTaxHero`→`RedPenHero`, `GenRankDiscoveries`→`CrossDataDiscoveries`)와 모바일 UX·시연 영상 개편이 필요하나 마감(`2027-01-11`) 전 충분 |
| **안 C** | 안 B + 배달·생활·클라우드 등 신규 구독 분야 확장 | `72~77 / 80` (+15~20) | 원장 조사·테스트 부담만 커지고 점수 효율은 안 B와 동일 |

**선정 이유 (안 B):** 사용자가 직접 안 B를 채택했습니다. 공모전 1차 심사에서 만점 받은 계산·GenRank 연결·SEO 인프라는 건드리지 않으면서, 감점이 집중된 독창성·첫 화면 즉시성·재방문·교차 데이터 발견·모바일 완성도·증거 가독성을 한 번에 끌어올립니다.

---

## 4. 신규 결정론적 엔진 설계 (SSR · 클라이언트 공용 순수 모듈)

모든 신규 엔진은 외부 네트워크·LLM·브라우저 전역 객체 없이 순수 함수로 동작하며, SSR 첫 HTML에서도 즉시 완전한 결과를 렌더링합니다.

### 4.1 카드 명세서 로컬 파서 (`src/engine/statementParser.ts`)

```ts
export interface ParsedStatementItem {
  brandId: string;
  brandName: string;
  rawLine: string;
  detectedAmountKrw: number | null;
  currency: 'KRW' | 'USD' | 'UNKNOWN';
  isIosInApp: boolean;
  iosReason: 'merchant-keyword' | 'amount-match' | null;
}

export interface ParsedStatementResult {
  items: ParsedStatementItem[];
  brandIds: string[];
  detectedIosBrandIds: string[];
  pastedAmountsByBrand: Record<string, number>;
  unrecognizedLines: string[];
  totalDetectedKrw: number;
}

export function parseBillingStatement(
  rawText: string,
  catalog?: CatalogLedger,
  fxRate?: number,
): ParsedStatementResult;
```

- **입력 보호 및 분리:** 최대 4,000자까지 처리하고 줄바꿈(`\n`), 슬래시(`/`), 쉼표(`,`, 단 천단위 숫자 내부 `13,500`은 보호), 가운뎃점(`·`) 기준으로 항목을 분리합니다.
- **21개 카탈로그 브랜드 별칭 사전 (`BRAND_ALIASES`):** 한글/영문/카드 가맹점 표기를 모두 매칭합니다.
  - 예: `netflix`(`넷플릭스`, `넷플`, `netflix`), `tving`(`티빙`, `tving`), `coupang-play`(`쿠팡플레이`, `쿠플`), `disney-plus`(`디즈니+`, `디즈니플러스`, `disney`), `wavve`(`웨이브`, `wavve`), `youtube-premium`(`유튜브 프리미엄`, `youtube premium`, `yt premium`, `유튜브`), `spotify`(`스포티파이`, `spotify`), `youtube-music`(`유튜브 뮤직`, `youtube music`, `yt music`), `melon`(`멜론`, `melon`), `apple-music`(`애플뮤직`, `apple music`), `genie`(`지니뮤직`, `지니`), `flo`(`플로`, `flo`), `millie`(`밀리의 서재`, `밀리`, `millie`), `willa`(`윌라`, `willa`), `ridi-select`(`리디셀렉트`, `리디`), `chatgpt`(`chatgpt`, `openai`, `챗지피티`, `gpt plus`), `claude`(`claude`, `anthropic`, `클로드`), `gemini`(`gemini`, `google one`, `google ai`, `제미나이`), `perplexity`(`perplexity`, `퍼플렉시티`), `naver-membership`(`네이버플러스`, `네이버 멤버십`, `naver plus`), `coupang-wow`(`쿠팡 와우`, `쿠팡와우`, `coupang wow`).
  - *(설계자 결정)* 긴 별칭부터 우선 매칭(`youtube music`이 `youtube premium`보다 먼저, `coupang play`가 `coupang wow`보다 먼저)해 부분 문자열 오탐을 방지합니다.
- **금액 추출:** 원화(`33,000원`, `13500`, `₩14,900`)와 달러(`$20`, `USD 20` → `calcDynamicKrw(usd, fxRate)` 부가세 10% 포함 환산)를 추출합니다. `100원 미만` 또는 `200,000원 초과` 비정상 숫자는 금액 미확인(`null`) 처리합니다.
- **iOS 인앱 수수료 자동 탐지:**
  1. 같은 줄에 `apple.com/bill`, `app store`, `앱스토어`, `인앱`, `itunes`, `apple` 키워드가 있는 경우(단, `apple music`/`애플뮤직` 단독 가맹점명만 있으면 제외) → `iosReason: 'merchant-keyword'`.
  2. 해당 브랜드에 `brand.iosPriceKrw`가 있고 `detectedAmountKrw >= brand.iosPriceKrw - 500`인 경우 → `iosReason: 'amount-match'`.
- **중복 병합:** 동일 `brandId`가 여러 줄 매칭되면 가장 높은 `detectedAmountKrw`와 `isIosInApp`의 OR 결과를 유지합니다.
- **내장 샘플 3종 (`SAMPLE_STATEMENTS`):**
  1. `월말 7.3만원 (iOS 2건)`: `Apple.com/bill ChatGPT 33,000원 / 넷플릭스 13,500원 / Spotify 11,900원 / 앱스토어 밀리의 서재 14,900원`
  2. `OTT 4종 동시결제`: `넷플릭스 13,500원 · 티빙 13,500원 · 웨이브 10,900원 · 디즈니+ 11,500원`
  3. `직장인 AI+유튜브`: `OpenAI 31,900원 / App Store YouTube Premium 19,500원 / 네이버플러스 4,900원`

### 4.2 빨간펜 영수증 진단 & 3대 누수세 분해 (`src/engine/redPenDiagnosis.ts`)

```ts
export type TaxLineStatus = 'bundle-saved' | 'swap-hint' | 'ios-extra' | 'optimal';

export interface RedPenLineItem {
  brandId: string;
  brandName: string;
  paidKrw: number;
  optimalAllocatedKrw: number;
  deltaKrw: number;
  status: TaxLineStatus;
  isIosDetected: boolean;
  genrankRank: number | null;
  genrankSlug: string;
}

export interface PersonaStamp {
  code: 'appstore-donor' | 'ott-stacker' | 'ai-rank1-payer' | 'bundle-missed' | 'saver-top';
  title: string;
  stampLabel: string;
  summary: string;
}

export interface RedPenDiagnosis {
  bundleMissTaxKrw: number;
  aiPopularityTaxKrw: number;
  confirmedAppStoreTaxKrw: number;
  potentialAppStoreTaxKrw: number;
  originalPaidTotalKrw: number;
  optimalTotalKrw: number;
  afterSwapTotalKrw: number;
  totalHeadlineCutKrw: number;
  totalWithSwapCutKrw: number;
  lineItems: RedPenLineItem[];
  persona: PersonaStamp;
}

export function buildRedPenDiagnosis(args: {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  detectedIosBrandIds: string[];
  pastedAmountsByBrand?: Record<string, number>;
  snapshot: SnapshotData;
  catalog?: CatalogLedger;
  fxRate: number;
}): RedPenDiagnosis;
```

- **3대 누수세 계산 규칙(부풀림 금지):**
  - `bundleMissTaxKrw = Math.max(0, result.savingsVsDirectKrw)` (공식 결합 경로만 적용해도 줄어드는 금액).
  - `aiPopularityTaxKrw = swaps[0]?.extraSavingsKrw ?? 0` (GenRank 동반언급 1순위 동급 대안으로 1건 교체 시 추가 절감액).
  - `confirmedAppStoreTaxKrw`: `detectedIosBrandIds`에 포함된 브랜드(명세서 파싱 또는 사용자가 직접 인앱 체크한 경우만)에 한해 `Math.max(0, (pastedAmountsByBrand?.[id] ?? brand.iosPriceKrw ?? direct) - direct)` 합산.
  - `potentialAppStoreTaxKrw`: `detectedIosBrandIds`에 **없지만** `brand.iosPriceKrw > direct`인 선택 브랜드의 잠재 차액 합계. 확정 절감 합계(`totalHeadlineCutKrw`)에는 넣지 않고, 영수증 하단에 *"iOS 결제 시 추가 +N원 가능"* 참고 줄로 분리합니다.
  - `totalHeadlineCutKrw = bundleMissTaxKrw + confirmedAppStoreTaxKrw`.
  - `totalWithSwapCutKrw = totalHeadlineCutKrw + aiPopularityTaxKrw`.
  - `originalPaidTotalKrw = result.directTotalKrw + confirmedAppStoreTaxKrw` (단, 명세서에서 `direct`보다 높은 금액이 입력된 경우 해당 초과분은 `confirmedAppStoreTaxKrw`와 별도로 표시하지 않고 일관되게 `paidKrw = Math.max(direct, pasted)` 기준 합산 — *(설계자 결정)* iOS 미확인 브랜드의 `paidKrw`는 `directPriceKrw`로 고정해 영수증 합계가 항상 `직구독 + 확인된 앱스토어세 = 취소선 원금`과 1원 단위까지 일치하게 만듭니다).
- **항목별 배분 (`optimalAllocatedKrw`):** *(설계자 결정)* 단일 오퍼(`coveredBrands.length === 1`)는 `effectivePriceKrw`를 그대로 배분하고, 결합 오퍼(`coveredBrands.length >= 2`)는 포함된 각 브랜드의 `directPriceKrw` 비율로 안분(마지막 항목에서 반올림 오차 보정)해 `lineItems` 합계가 정확히 `optimalTotalKrw`와 일치하도록 합니다.
- **영속성 및 공유 규칙 *(설계자 결정)*:**
  - `detectedIosBrandIds`는 브라우저 `localStorage`(`STORAGE_SAVED_KEY`)와 `src/engine/shareState.ts`의 선택 URL 쿼리 파라미터 `ios=chatgpt,millie`에 저장합니다.
  - `detectedIosBrandIds`가 비어 있을 때 `serializeShareQuery`는 `ios` 파라미터를 생략하고 `parseShareQuery`도 반환 객체에서 `iosBrandIds` 키를 생략합니다(기존 `modelId`와 동일 패턴) — 이를 통해 `tests/export.test.ts` 74행의 `toEqual` 계약을 수정 없이 보존합니다.
  - 명세서 원문 텍스트와 `pastedAmountsByBrand`는 개인정보 보호를 위해 클라이언트 세션 메모리에만 유지합니다(URL 직렬화·서버 전송 금지). `?ios=...` 공유 링크로 복원할 때 `buildRedPenDiagnosis`는 각 브랜드의 `brand.iosPriceKrw`로 폴백해 진단명 도장과 총액을 그대로 재현합니다.
- **개인화 진단명 (`persona`) 결정 우선순위 *(설계자 결정)*:**
  1. `confirmedAppStoreTaxKrw >= 3000` → `appstore-donor` (`앱스토어 수수료 기부형`, 도장 `수수료 누수`)
  2. 선택된 `ott` 브랜드 `>= 3`개 → `ott-stacker` (`OTT 동시결제 과다형`, 도장 `구독 중복`)
  3. `bundleMissTaxKrw >= 5000 && bundleMissTaxKrw >= aiPopularityTaxKrw` → `bundle-missed` (`결합 경로 누락형`, 도장 `결합 누락`)
  4. `aiPopularityTaxKrw >= 5000` → `ai-rank1-payer` (`AI 1위 정가 납부형`, 도장 `인기세 납부`)
  5. 그 외 → `saver-top` (`구독 절약 상위권형`, 도장 `최적 근접`)
  *(기본 `/` 조합 `chatgpt + netflix + spotify + millie`는 `bundleMissTaxKrw = 14,600원 ≥ aiPopularityTaxKrw = 12,100원`이므로 `결합 경로 누락형`이 표시됩니다.)*
- **영수증 SVG/PNG 확장 (`src/engine/types.ts`, `src/engine/receipt.ts`):**
  - `ReceiptPayload`에 선택 필드(`personaTitle?`, `bundleMissTaxKrw?`, `aiPopularityTaxKrw?`, `confirmedAppStoreTaxKrw?`, `originalPaidTotalKrw?`)를 하위 호환으로 추가.
  - `generateReceiptSvg`는 선택 필드가 있으면 **진단명 배지 · 3대 누수세 분해 · 취소선 원금 → 공식 최저가**를 표시하고, 생략되면 기존 레이아웃을 유지합니다(`tests/review-fixes.test.ts`의 `8개 오퍼 도장-푸터 간격 ≥ 40px` 단언 보존).

### 4.3 3개월 구독 로테이션 엔진 & 다중 일정 `.ics` (`src/engine/rotation.ts`, `src/engine/ics.ts`)

```ts
export interface RotationSwitchAction {
  kind: 'keep' | 'pause' | 'start' | 'slot-switch' | 'expiry-alert';
  brandId: string;
  brandName: string;
  reason: string;
  genrankUrl?: string;
}

export interface RotationMonthPlan {
  monthOffset: 0 | 1 | 2;
  year: number;
  month: number;
  label: string; // 예: "1개월 차 · 2027.01"
  activeBrandIds: string[];
  pausedBrandIds: string[];
  monthlyTotalKrw: number;
  optimalResult: OptimizeResult;
  switchActions: RotationSwitchAction[];
}

export interface RotationPlan {
  mode: 'slot-conflict' | 'multi-pool' | 'graph-rotation' | 'single-fixed';
  summaryText: string;
  months: [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan];
  deferredBrandIds: string[];
  simultaneous3MonthKrw: number;
  rotation3MonthKrw: number;
  extra3MonthSavingsKrw: number;
  billingDay: number;
  sourceCategoryKeys: GenRankCategoryKey[];
}

export function buildRotationPlan(args: {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  snapshot: SnapshotData;
  catalog?: CatalogLedger;
  billingDay?: number;
}): RotationPlan;
```

- **기준 월 계산 (`referenceDate` 기반, `Date.now()` 미사용):**
  - `constraints.referenceDate`(기본 `'2026-12-30'`)에서 KST 기준 `monthOffset = 0, 1, 2`의 `(year, month)`를 계산합니다. *(설계자 결정)* 월말(`referenceDate` 일자 `>= 25`)이면 `monthOffset = 0`을 다음 달(`+1`개월) 시작 기준으로 잡아 결제 직전 시점에 맞는 현실적인 일정을 제시합니다.
- **4가지 로테이션 모드 우선순위 *(설계자 결정)*:**
  1. **`multi-pool`:** 동일 UI 카테고리(`ott`, `ai`, `reading`, `music`)에 `>= 2`개 브랜드가 선택된 경우.
     - 우선순위 정렬 기준에 따라 매월 카테고리당 1개 슬롯만 활성(나머지는 일시 해지)하도록 1~3개월 차에 배분합니다.
     - 한 카테고리에 **4개 이상** 브랜드가 선택된 경우(예: 샘플 2 `OTT 4종: netflix, tving, wavve, disney-plus`) 4번째 이후 브랜드는 누락하지 않고 `deferredBrandIds`(`4개월 차 대기 슬롯`)에 명시해 `RotationTimelinePanel`에 투명하게 표시합니다.
     - 매월 `optimizeBundle`로 계산한 3개월 합계 `rotation3MonthKrw = sum(month.monthlyTotalKrw)`를 `simultaneous3MonthKrw = optimizeBundle(selectedBrandIds).optimalTotalKrw × 3`과 비교합니다. 만약 `rotation3MonthKrw >= simultaneous3MonthKrw`이면 강제로 쪼개지 않고 동시 결합을 유지하며 *"현재 조합은 동시 결합 유지가 로테이션보다 저렴합니다"*를 안내합니다.
     - *(샘플 2 검증 예시: 동시결제 `21,300원 × 3 = 63,900원` vs 로테이션 `4,900 + 3,900 + 9,900 = 18,700원`, `-45,200원`, `Wavve`는 `deferredBrandIds`.)*
  2. **`slot-conflict`:** 카테고리당 1개 이하이고 `netflix`와 `spotify`가 동시에 선택된 경우(기본 `/` 종합 1위 `chatgpt + netflix + spotify + millie`가 이 모드에 해당).
     - **비충돌 슬롯 전환(일시 정지) 방식 *(설계자 결정)*:** 두 서비스를 추가구독(`+5,900원`)으로 동시에 유지하지 않고, **1개월 차 `넷플릭스`(네이버 슬롯 4,900원 · Spotify 일시 중지) → 2개월 차 `Spotify`(네이버 슬롯 4,900원 · 넷플릭스 일시 중지) → 3개월 차 `넷플릭스`(Spotify 일시 중지)**로 교대합니다.
     - 기본 `/` 기준 월 청구액이 `54,600원(3개월 163,800원)` → `48,700원(3개월 146,100원)`으로 줄어 **3개월 `17,700원` 추가 절약**(`-5,900원/월`)됩니다. 타임라인 하단에 GenRank `/graph` 1순위 스왑(`ChatGPT → Google Gemini`) 안내를 보조 팁으로 병기합니다.
  3. **`graph-rotation`:** 카테고리당 1개 이하이고 `netflix + spotify` 슬롯 충돌이 없는 경우(예: `chatgpt + netflix + melon + millie`, 샘플 3 `chatgpt + youtube-premium + naver-membership`).
     - GenRank `/graph` 동반언급 상위 후보 중 공식 결합가 또는 정가가 더 저렴하거나 주간 순위가 상승한(`previous_rank - rank > 0`) 동급 브랜드를 최대 1~2개 분야에서 찾아 1개월 차(현재 조합) → 2개월 차(교체 조합) → 3개월 차(복귀 또는 2순위 후보)로 편성합니다.
  4. **`single-fixed`:** 선택 0개이거나 교체 후보가 전혀 없는 경우 빈 안내와 함께 `AI 1위 조합 채우기` 액션을 제공합니다.
- **우선순위 정렬 기준 (동일 풀/후보 정렬) *(설계자 결정)*:**
  1. **현재 사용자 `constraints`(`allowAnnual`, `allowAds`, `allowContract`, `isStudent`, `carrier`)에서 이용 가능한 오퍼 중 14일 이내 만료 임박(`expiresAt`, 아직 미만료) 오퍼를 보유한 브랜드** 최우선(예: `allowAnnual: true` + `wavve` 선택 시 `wavve-yearend-annual`, `2026-12-31` 만료 임박 배지 부착; 기본 `allowAnnual: false`에서는 제외)
  2. **GenRank 주간 순위 상승 폭(`previous_rank - rank > 0`) 큰 브랜드** 우선(예: `Spotify ↑1`, `Claude ↑1`, `리디셀렉트 ↑1`)
  3. **GenRank 주간 순위(`rank`) 오름차순**
- **`.ics` 3회 개별 알림 확장 (`src/engine/ics.ts`):**
  - 기존 `generateBillingIcs`는 변경 없이 보존합니다.
  - 신규 `generateRotationIcs(plan: RotationPlan, billingDay: number, now?: Date): string`을 추가해 3개월 각 전환일 `D-2`(말일 클램핑 적용, 1일 미만이면 전달 말일 또는 당일 1일 클램핑)에 개별 `VEVENT` 3건(`UID` 고유, `CRLF`, `escapeIcsText`)을 담습니다.
  - `GET /api/ics`는 기존 단일 월간 알림 계약을 유지하고, 클라이언트 로테이션 카드의 `[3개월 교체 캘린더(.ics)]` 버튼은 `generateRotationIcs`로 즉시 내려받습니다.

### 4.4 교차 데이터 3대 발견 & 내 영수증 주간 영향 (`src/engine/aiTax.ts` 확장)

기존 `computeAiModelProfiles`, `extractGenRankDiscoveries`, `extractWeeklyMovers` 등 모든 export는 하위 호환(`tests/ai-tax.test.ts` 보존)을 위해 그대로 유지하고, 아래 두 함수를 추가합니다.

```ts
export interface CoMentionBundleCliff {
  brandAId: string;
  brandAName: string;
  brandASlug: string;
  brandBId: string;
  brandBName: string;
  brandBSlug: string;
  categoryKey: GenRankCategoryKey;
  coMentions: number;
  surfaces: number;
  directPairKrw: number;
  optimalPairKrw: number;
  savingsKrw: number;
  savingsPct: number;
  annualSavingsKrw: number;
}

export interface RankPriceInversionItem {
  id: string;
  label: string;
  categoryKey: GenRankCategoryKey;
  brandAId: string;
  brandAName: string;
  brandARank: number | null;
  brandASlug: string;
  priceAKrw: number;
  brandALabel: string;
  brandBId?: string;
  brandBName?: string;
  brandBRank?: number | null;
  brandBSlug?: string;
  priceBKrw: number;
  brandBLabel: string;
  ratio: number; // 예: 4.1, 2.4
  annualGapKrw: number;
}

export interface CrossDataDiscoverySet {
  coMentionBundleCliffs: CoMentionBundleCliff[];
  rankPriceInversions: RankPriceInversionItem[];
  citationBlindSpot: {
    hubInMembershipTop25: number;
    unofficialCitationCount: number;
    unofficialDomains: string[];
    nonMembershipOfficialMentions: number;
    nonMembershipTotalResponses: number;
    nonMembershipOfficialRatePct: number;
    sampleQuestionSlug: string | null;
    inAppWarningMentions: number;
  };
}

export interface WeeklyReceiptImpact {
  affectedMovers: Array<{
    brandId: string;
    brandName: string;
    previousRank: number;
    rank: number;
    delta: number;
    relation: 'selected' | 'swap-alt';
    priceDeltaNote: string;
  }>;
  expiringOffers: Array<{
    offerId: string;
    name: string;
    expiresAt: string;
    daysLeft: number;
  }>;
  headline: string;
}
```

- **공통 기준 조건 *(설계자 결정)*:** `extractCrossDataDiscoveries`는 `server/seo.ts`·`server/og.ts`와 동일한 공개 표준 기준(`carrier: 'MVNO'`, `allowAds: true`, `allowContract: false`, `allowAnnual: false`, `isStudent: false`, `ownedMemberships: []`, `fxRate`, `referenceDate`)으로 계산하며, 화면에 `"알뜰폰·광고형 허용 기준"`을 함께 표기합니다.
- **실제 `data/snapshot.json` × `data/catalog.json` 기준 검증 값:**
  1. **AI 동반추천 세트 결합 절벽 (`coMentionBundleCliffs`, `/graph` × 원장):**
     - 정렬·필터 *(설계자 결정)*: `savingsPct >= 50` (반값 이상 절감 결합 절벽)을 `coMentions` 내림차순 상위 3쌍으로 선정합니다(향후 회차에서 3쌍 미만이면 `>= 30%`로 자동 완화).
     - `TVING + 넷플릭스` (96회 동반언급, 6개 서비스) — 직구독 `27,000원` → 공식 결합 `8,800원` (**`-67.4%`**, 연 `218,400원` 절약)
     - `TVING + 쿠팡플레이` (95회 동반언급, 6개 서비스) — 직구독 `21,390원` → 공식 결합 `3,900원` (**`-81.8%`**, 연 `209,880원` 절약)
     - `쿠팡플레이 + 넷플릭스` (80회 동반언급, 6개 서비스) — 직구독 `21,390원` → 공식 결합 `4,900원` (**`-77.1%`**, 연 `197,880원` 절약)
  2. **AI 순위 vs 한국 실체감가 역전 (`rankPriceInversions`, `/rankings` × 원장):**
     - 단일 통일 알고리즘 *(설계자 결정)*: 4대 핵심 카테고리(`ott`, `music`, `reading`, `ai`)별 GenRank 상위 3위(`rank !== null && rank <= 3`) 카탈로그 브랜드에 대해 `highKrw = Math.max(directPriceKrw, brand.iosPriceKrw ?? directPriceKrw)`(라벨: `iosPriceKrw > directPriceKrw`이면 `앱 결제`, 아니면 `웹 직구독`)와 `lowKrw = optimizeBundle([brand.id], baselineConstraints, catalog, snapshot).optimalTotalKrw`를 계산합니다. **`lowKrw <= 0`인 브랜드(예: `쿠팡플레이` AVOD 0원)는 비율 발산을 막기 위해 분모에서 제외**합니다. 각 카테고리에서 `A.highKrw > B.lowKrw`를 만족하며 `A.highKrw / B.lowKrw`가 최대인 쌍 `(A, B)`(동일 브랜드 `A === B` 허용)를 1건씩 뽑고 `ratio` 내림차순으로 정렬합니다.
     - `ott`: `TVING`(#2 앱 결제 `16,000원`) vs `TVING`(#2 공식 `3,900원`) — **4.1배**
     - `reading`: `밀리의 서재`(#1 앱 결제 `14,900원`) vs `리디셀렉트`(#3 공식 `4,900원`) — **3.0배**
     - `music`: `YouTube Music`(#2 웹 직구독 `11,900원`) vs `Spotify`(#1 공식 `4,900원`) — **2.4배** (정가는 동일 `11,900원`)
     - `ai`: `ChatGPT`(#1 앱 결제 `33,000원`) vs `Google Gemini`(#3 공식 `19,800원`) — **1.7배** (연 `158,400원` 차; 웹 정가 `31,900원` 기준 `1.6배`, 연 `145,200원` 차)
  3. **공식 허브 0건 vs 비공식 인용 3건 (`citationBlindSpot`, `/citations` + `/questions`):**
     - 멤버십 TOP 25 내 통신사·포털 결합 허브(`유독`·`T우주`·`KT구독`) 진입 **0건**, 비공식 계정공유(`pickle.plus`) 인용 **3건**, 비멤버십 일반 문항 공식 경유 언급 **3/48건(`6.3%`)** 및 인앱 경고 **6건**.
     - *(설계자 결정)* 독창성 감점 회피를 위해 *"AI 추천 감사"* 같은 제목 대신 **"검색하면 놓치는 공식 결합 경로 · 주의 인용 출처"**로 표현하고, 출처 검증(`/questions/:slug`, GenRank `/q/`, `/c/`, `/e/`) 링크를 전면 제공합니다.
  4. **내 영수증 주간 영향 만료 필터 (`computeWeeklyReceiptImpact`) *(설계자 결정)*:**
     - `expiringOffers`는 현재 사용자 `constraints`(`allowAnnual`, `allowAds`, `allowContract`, `isStudent`, `carrier`)에서 이용 가능하고 선택·대안 브랜드와 교차하는 14일 이내 미만료 오퍼만 포함합니다. 따라서 기본 `MVNO + allowAnnual: false`에서는 `expiringOffers`가 빈 배열로 유지되고 실제 조합에 영향을 주는 주간 순위 변동(`Spotify #2→#1 ↑1`, `Claude #3→#2 ↑1`, `리디셀렉트 #4→#3 ↑1`)이 상단에 노출되며, `wavve + allowAnnual: true` 선택 시 `D-1 Wavve 연말 특가 (2026-12-31 종료)`가 자동 노출됩니다.

---

## 5. 화면 구성 · 와이어프레임 · 디자인 및 모바일 체계

### 5.1 데스크톱 (`1440×900`) 와이어프레임

```text
+---------------------------------------------------------------------------------+
| [S] 구독메타 SubMeta   홈 | 분야별 순위 | 브랜드 | 질문·근거 | 예산 | 혜택 | 분담  [2026-12-27] [새로고침] |
+---------------------------------------------------------------------------------+
| [정기 스냅샷] 측정 주: 2026-12-27 (GenRank v7.3) · GenRank.com ↗ | 내 조합 주간 변동: Spotify ↑1 · 리디 ↑1 |
+---------------------------------------------------------------------------------+
| 월말 카드 명세서 보고 결제 바꾸기 전 3분 · 매월 말일 다음 달 슬롯 교체           |
| <h1> 카드 명세서를 넣으면 3초 만에 빨간펜으로 구독료를 깎아줍니다                 |
+---------------------------------------------------+-----------------------------+
| LEFT (minmax(0, 1fr))                             | RIGHT (390px sticky top-20) |
| +-----------------------------------------------+ | +-------------------------+ |
| | 01 명세서 붙여넣기 / 내 구독 선택              | | | [도장] 결합 경로 누락형   | |
| | [카드 문자 붙여넣기 textarea 2줄] [빨간펜 교정] | | | SUBMETA RED-PEN RECEIPT | |
| | 샘플: [월말 7.3만(iOS)] [OTT 4종] [직장인]    | | | ~~월 69,200원~~         | |
| | --------------------------------------------- | | | 월 54,600원 (-14,600원) | |
| | 빠른 프리셋 · 카테고리 탭 · 21개 브랜드 칩     | | | · 결합 누락세 -14,600원 | |
| | 통신사(알뜰/SKT/KT/LGU) · 조건 토글           | | | · AI 인기세   -12,100원 | |
| +-----------------------------------------------+ | | · 앱스토어세      0원   | |
| +-----------------------------------------------+ | | (iOS 결제 시 +4,100원)  | |
| | 02 최적 공식 경로 (D-7 만료 · 공식 링크)       | | | 품목별 빨간펜 교정 줄    | |
| | 03 동급 대안 스왑 (1클릭 적용/되돌리기)       | | | 해지→가입 체크리스트    | |
| +-----------------------------------------------+ | | [PNG저장] [.ics] [복사] | |
| +-----------------------------------------------+ | +-------------------------+ |
| | 04 3개월 구독 로테이션 시간표 (GenRank 연동)   | |                             |
| | 1개월 차(01월) → 2개월 차(02월) → 3개월 차(03월)| |                             |
| | 동시구독 vs 로테이션 3개월 차액 · [3개월 .ics] | |                             |
| +-----------------------------------------------+ |                             |
+---------------------------------------------------+-----------------------------+
| 05 GenRank × 한국 요금 원장에서 찾은 3가지 (비대칭 에디토리얼 레이아웃, 3열 KPI 격자 없음) |
| [좌 60%: 세트 동반추천 -67~-82% 결합 절벽 표] | [우 40%: 순위 vs 실체감가 1.7~4.1배 역전 막대] |
| [하단 전폭 띠: 공식 허브 0건 vs 비공식 pickle.plus 3건 · 근거 원문 링크]         |
+---------------------------------------------------------------------------------+
| 도감 색인 (5 분야 · 21 브랜드 · 대표 질문 링크) | 보조 도구 (예산 · 숨은 혜택 · 공동분담) |
+---------------------------------------------------------------------------------+
```

### 5.2 모바일 (`375×812`) 와이어프레임

```text
+-----------------------------------+
| [S] 구독메타         [새로고침] [=] |
+-----------------------------------+
| 월말 결제 바꾸기 전 · 2026-12-27   |
| <h1> 3초 만에 빨간펜 구독 교정     |
| +-------------------------------+ |
| | ~~69,200~~ -> 54,600원/월     | |
| | [결합 경로 누락형] -14,600원  | |
| +-------------------------------+ |
+-----------------------------------+
| [입력·경로] [빨간펜 영수증] [로테이션] | <- sticky top-14 mobile tab bar
+-----------------------------------+
| [카드 문자 붙여넣기 2줄]           |
| [빨간펜 교정하기]                  |
| 샘플: [7.3만 iOS] [OTT 4종] [직장인]|
| --------------------------------- |
| 2열 브랜드 칩 (min-h 44px)         |
| 통신사 · 조건 토글                 |
| --------------------------------- |
| 02 최적 공식 경로 (단일 열 카드)   |
| 03 동급 대안 스왑 (1클릭 버튼)     |
| --------------------------------- |
| [빨간펜 영수증 + 3대 누수세 분해]  |
| [PNG 저장] [.ics] [공유 링크]      |
| --------------------------------- |
| [3개월 로테이션 세로 타임라인]     |
| [3개월 교체 캘린더(.ics)]          |
| --------------------------------- |
| [교차 데이터 3대 발견 - 세로 스택] |
+-----------------------------------+
| 월 54,600원 (-14,600) [영수증 ↑]  | <- fixed bottom-0 + safe-area
+-----------------------------------+
```

### 5.3 디자인 체계 & CSS 규칙 (`src/styles/theme.css`)

- **색상 유지:** 한지 `#EFECE7`, 종이 `#F7F3EC`, 먹 `#191715`, 보조 먹 `#59534B`, 경계 `#DCD5C9`, 주홍 빨간펜 `#C43A24`(본문 텍스트 대비용 `#A9311D`), 청록 절약 `#146B4A`, 경고 호박 `#9A5200`.
- **신규 빨간펜 스타일 (`.redpen-strike`, `.redpen-stamp`):**
  - `.redpen-strike`: 원금 숫자 위에 `-4deg` 기울기의 `2px solid #C43A24` 빨간펜 삭선(가상 요소 `::after`, `prefers-reduced-motion: reduce` 준수).
  - `.redpen-stamp`: 진단명 도장(`border: 2px solid #C43A24`, 미세 회전 `-1.6deg`, 인쇄 잉크 느낌의 이중 안쪽 선).
- **명시적 모바일 `@media (max-width: 767px)` 규칙:**
  - `html` 기준 여백/타이포 스케일 조정, `.redpen-hero-title` `24px / line-height: 1.24`, `.mobile-tab-bar` (`position: sticky; top: 56px; z-index: 25; overflow-x: auto`), `.receipt-surface` 톱니 폭 축소(`12px × 6px`), 하단 고정 바 `padding-bottom: calc(0.625rem + env(safe-area-inset-bottom))`, 모든 터치 타깃 `min-height: 44px`, 가로 넘침 0px.
- **하이드레이션 안전 모바일 탭:** *(설계자 결정)* SSR HTML에는 검색엔진 색인을 위해 모든 섹션을 `display: none`으로 숨기지 않고 전체 렌더합니다. 클라이언트에서 모바일 탭(`[입력·경로]`, `[빨간펜 영수증]`, `[로테이션·발견]`)을 누르면 해당 섹션(`#sec-picker`, `#receipt-panel`, `#sec-rotation`)으로 부드럽게 스크롤하고 `aria-current="location"` 활성 탭을 표시합니다.
- **홈 텍스트 다이어트:** 중복 서론과 6모델 탭 설명을 제거해 홈 첫 HTML 가시 텍스트를 기존 `6,473자`에서 **약 `3,200~4,000자` 이하**로 줄입니다.
- **헤더 라벨:** `SiteHeader.tsx`의 `"질문 감사"` → `"질문·근거"` 변경(7개 URL 경로 불변).

---

## 6. 컴포넌트 재구성 · 코드 정리 · SEO/OG · README · 시연 영상

### 6.1 신규/변경/삭제 파일 지도

| 작업 | 경로 | 역할 |
|---|---|---|
| 신규 | `src/engine/statementParser.ts` | 카드 명세서 로컬 결정론적 파서 · 21개 브랜드 별칭 · iOS 수수료 탐지 · 샘플 3종 |
| 신규 | `src/engine/redPenDiagnosis.ts` | 3대 누수세 분해 · 항목별 안분 교정 · 개인화 진단명 도장 |
| 신규 | `src/engine/rotation.ts` | GenRank `/graph`·`/rankings`·슬롯 배타·만료 기반 3개월 구독 로테이션 |
| 신규 | `src/hooks/useEditionData.ts` | `App.tsx`에서 분리한 API 로딩·800ms 지연(`slow`)·오류(`error`)·폴백(`fallback`)·재시도·중단(`AbortController`) 훅 |
| 신규 | `src/components/RedPenHero.tsx` | 초슬림 1줄 히어로 + 명세서/샘플 즉시 교정 입력 바(`AiTaxHero.tsx` 대체) |
| 신규 | `src/components/RotationTimelinePanel.tsx` | 3개월 구독 로테이션 일정표 + 동시구독 대비 절약 + `.ics` 저장 |
| 신규 | `src/components/CrossDataDiscoveries.tsx` | 비대칭 에디토리얼 3대 교차 데이터 발견(`GenRankDiscoveries.tsx` 대체) |
| 신규 | `docs/screenshots/desktop-home.png` | 실제 빌드 서버 `1440×900` 데스크톱 첫 화면 캡처 |
| 신규 | `docs/screenshots/mobile-home.png` | 실제 빌드 서버 `375×812` 모바일 첫 화면 캡처 |
| 신규 | `tests/v5-engines.test.ts` | 명세서 파서·빨간펜 진단·3개월 로테이션·`generateRotationIcs`·교차 발견·주간 영향 단위 테스트 |
| 수정 | `src/engine/aiTax.ts` | 기존 export 유지 + `extractCrossDataDiscoveries`, `computeWeeklyReceiptImpact` 추가 |
| 수정 | `src/engine/ics.ts` | 기존 `generateBillingIcs` 유지 + `generateRotationIcs` 추가 |
| 수정 | `src/engine/receipt.ts`, `src/engine/types.ts` | `ReceiptPayload` 선택 필드 추가 및 SVG 빨간펜/진단명 렌더링 |
| 수정 | `src/components/ReceiptSidebar.tsx` | 빨간펜 취소선 원금 · 3대 누수세 · 진단명 도장 · iOS 확인 토글 UI 통합 |
| 수정 | `src/components/DataStatusBanner.tsx` | 내 조합에 영향을 주는 주간 순위 변동·만료 임박 요약(`WeeklyReceiptImpact`) 전면 배치 |
| 수정 | `src/components/SiteHeader.tsx` | `"질문 감사"` → `"질문·근거"` 라벨 변경 |
| 수정 | `src/pages/HomePage.tsx` | v5.0 2단 즉시 교정 + 로테이션 + 교차 발견 + 모바일 빠른 점프 탭 레이아웃 |
| 수정 | `src/App.tsx` | `useEditionData` 사용 및 명세서 파싱 상태(`detectedIosBrandIds`, `pastedAmountsByBrand`) 연결 |
| 수정 | `src/styles/theme.css` | `.redpen-strike`, `.redpen-stamp`, `.mobile-tab-bar`, `@media (max-width: 767px)` 규칙 추가 |
| 수정 | `server/seo.ts`, `server/og.ts` | 홈 메타·`/og.png` 문구를 v5.0(빨간펜 교정 · 3개월 로테이션 · 세트 결합 -67% 절벽)으로 갱신 |
| 수정 | `README.md` | **4.5KB 이하**로 재구성 (상단 15~40줄 내 실행법, 데스크톱·모바일 스크린샷, API 표, 파일 지도) |
| 수정 | `tests/ui-ssr-render.test.ts`, `tests/snapshot-render.test.ts` | v5.0 홈 마크업·비금지어·모바일 바·로테이션·교차 발견 단언 갱신 |
| 삭제 | `src/components/FlexibilityAuditTab.tsx` | 미사용 레거시 파일(27KB) 삭제 |
| 삭제 | `src/components/AiTaxHero.tsx`, `src/components/GenRankDiscoveries.tsx` | v5.0 신규 컴포넌트로 대체 *(외부 참조 제거 후 삭제)* |

### 6.2 `README.md` 재구성 기준 (≤ 4.5KB)

심사위원이 앞부분만 읽어도 모든 필수 근거를 바로 확인하도록 아래 순서를 엄격히 지킵니다.
1. **제목 + 2줄 소개 + 배포 주소(`https://submeta-kr.cloud.run`) + 시연 영상** (1~10줄)
2. **데스크톱(`1440px`) / 모바일(`375px`) 실제 화면 스크린샷 나란히 배치** (`docs/screenshots/*.png`, 11~14줄)
3. **로컬 실행 및 검증 방법** (`npm install`, `npm run build`, `npm start`, `npm test`, **15~38줄 이내**)
4. **핵심 기능 3가지 요약** (명세서 빨간펜 교정 · 3개월 로테이션 · 교차 데이터 3대 발견)
5. **GenRank.com API v2 호출 경로 표 (7개 엔드포인트, 36콜) & 캐싱/키 격리**
6. **심사 근거 핵심 파일 지도 (8줄):** SSR/SEO(`server/seo.ts`, `src/router.ts`, `server/og.ts`), API 지연/오류/폴백(`src/hooks/useEditionData.ts`, `src/components/DataStatusBanner.tsx`), 엔진(`src/engine/statementParser.ts`, `src/engine/redPenDiagnosis.ts`, `src/engine/rotation.ts`), 모바일 반응형(`src/styles/theme.css`).

*(설계자 결정)* `README.md`는 `wc -c README.md` 기준 **4,500바이트 이하**를 테스트/검증 기준으로 못 박아 이후 편집에서도 비대화되지 않게 합니다.

### 6.3 60초 시연 영상(v5.0) 촬영 구성안

기존 v4.0 영상(`submeta-demo-v4.srt`)에 없던 **명세서 즉시 교정 · 3개월 로테이션 · 375px 모바일 화면**을 반영한 60초 구성안입니다.

- `00–08s` 월말 카드 명세서 문자(`Apple.com/bill ChatGPT 33,000원...`) 붙여넣기 → 1초 만에 **빨간펜 삭선 + 진단명 도장 + 3대 누수세** 분해 장면
- `08–20s` `OTT 4종` 샘플 전환 → `TVING + 넷플릭스` 공식 결합(`27,000→8,800원`, `-67.4%`) + 1클릭 동급 스왑
- `20–32s` **3개월 구독 로테이션 시간표** → 동시구독 vs 로테이션 3개월 절약액 + `[3개월 교체 캘린더(.ics)]` 다운로드
- `32–47s` **모바일 `375×812` 실제 화면 시연 (15초)**: 상단 압축 빨간펜 요약 · sticky 3탭 전환 · 2열 브랜드 칩 · 하단 고정 요약 바 · PNG 영수증 저장
- `47–55s` **교차 데이터 3대 발견**(`-67~-82%` 결합 절벽 · `1.7~4.1배` 가격 역전 · 공식 허브 0건 vs `pickle.plus` 3건) 및 GenRank 원문 링크·측정 주(`2026-12-27`)
- `55–60s` 개별 브랜드/질문 URL (`/brands/chatgpt`, `/questions/...`), 배포 주소(`submeta-kr.cloud.run`) 마무리

---

## 7. 구현자에게 위임할 사항 (What's Left to the Builder)

- 세부 Tailwind CSS 간격·여백·보더 굵기 조정(단, 가로 넘침 0px, WCAG AA 대비 `>= 4.5:1`, `44px` 터치 타깃, 금지 클래스/문구 기준 엄수).
- Playwright 또는 헤드리스 Chromium으로 로컬 빌드 서버(`127.0.0.1`)를 열어 `docs/screenshots/desktop-home.png`(`1440×900`) 및 `docs/screenshots/mobile-home.png`(`375×812`) 실제 캡처를 생성하는 방식(리포지토리 영구 의존성 추가 없이 실행).
- `tests/v5-engines.test.ts` 내 경계 케이스 픽스처 구성 및 `src/hooks/useEditionData.ts` 내부 타입 분리 세부.
- 배포 환경(Cloud Run) 재배포 및 `GENRANK_API_KEY` 연동 상태(`/api/health`의 `source`) 최종 확인 절차(사용자 승인 후 진행).

---

## 8. 검증 계획 (Verification)

1. **단위·통합 테스트:**
   - `npm run check-catalog -- --offline-audit`
   - `npm test` — 기존 테스트 11개 + 갱신된 `ui-ssr-render.test.ts`·`snapshot-render.test.ts` + 신규 `v5-engines.test.ts` 전원 통과.
   - `npm run build` — 타입 검사 + `dist/client` + `dist/server` + `dist-server/index.mjs` 빌드 성공.
2. **시크릿 격리 & 코드/문서 크기 점검:**
   - `rg -n "GENRANK_API_KEY" src server scripts tests` → 런타임 참조가 `server/genrank.ts`뿐임을 확인.
   - `wc -c README.md` → `<= 4500` 바이트, 실행 명령이 15~40번째 줄 안에 위치함 확인.
   - 미사용 `FlexibilityAuditTab.tsx` 삭제 확인.
3. **로컬 SSR 서버 & 실제 브라우저 검증:**
   - `/`, `/brands/chatgpt`, `/categories/software-ai-assistants`, `/questions/ai-assistants-best-general`, `/tools/budget`, `/robots.txt`, `/sitemap.xml`, `/og.png`, 301 리다이렉트, 404(`noindex`) HTTP 상태 및 첫 HTML 본문·메타 확인.
   - 홈 첫 HTML 가시 텍스트 `<= 4,500자`, 콘솔 오류·하이드레이션 경고 0건, 6모델 비교 탭 부재 확인.
   - 데스크톱(`1440×900`) 및 모바일(`375×812`) 뷰포트에서 가로 넘침 0px, 명세서 붙여넣기 → 빨간펜 교정 → 3개월 로테이션 → `.ics` 다운로드 → 오류/지연 상태 배너 동작 확인 및 실제 스크린샷 2종 육안 검수.
