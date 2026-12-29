# 구독메타 (SubMeta) v2.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** GenRank.com API v2 실시간 주간 데이터(`2026-12-27`, `methodology v7.3`)의 AI 답변 원문 사각지대 감사(`/questions/{slug}/results`)·동반언급(`/graph`)·6모델 합의(`/matrix`)·인용출처(`/citations`)와 2026-12-28 한국 7대 공식 절약 루트 원장을 결합해, ① AI 추천 사각지대 실측 감사, ② 공식 최저가 결제 경로 탐색(Exact Set-Cover DP + 배타슬롯 + 조건부 추가구독 + 만료가드 + 실시간 환율), ③ 동급 대안 1클릭 스왑, ④ 구독 유연성 등급(S~D) 및 실제 질문 도감, ⑤ 3단 절약 영수증(PNG/SVG/공유 URL/`.ics`/체크리스트/10초 제보)을 제공하는 무상태 웹 서비스 **「구독메타 (SubMeta)」**를 구축한다.

**Architecture:** Node.js 22 + Express 단일 풀스택 서버가 `/api/*`에서 GenRank API v2와 일간 환율(USD→KRW)을 Stale-While-Revalidate(SWR, 50ms 이내 즉시 응답 + 백그라운드 Single-Flight 갱신)로 제공하고, 빌드된 React 19 + TypeScript + Tailwind CSS v4 SPA를 서빙한다. 최적화·스왑·유연성 채점·사각지대 감사·내보내기 로직은 순수 함수 모듈(`src/engine/*`)로 분리하고, GitHub Actions 워크플로로 공식 요금 URL·만료일·텍스트 해시 변동을 주기적으로 감지한다.

**Tech Stack:** Node.js 22, TypeScript, React 19, Vite, Tailwind CSS v4, Express, esbuild, Vitest, GitHub Actions

**Spec:**
- 메인 기획서 및 v2.0 초안: [Gen Rank 공모전](https://app.notion.com/p/441b2e456ba3801b8e44e0f9f64a3224)
- 2026-12-28 7대 공식 절약 루트 원장: [구독 루트](https://app.notion.com/p/444b2e456ba380228acfd51662fc012a)
- 핵심 기능 요구사항 표: [구독관리 기능 표](https://app.notion.com/p/441b2e456ba380a38fd0cb63029b3dd6)

---

## Global Constraints

- **No Dockerfile by Default:** `Dockerfile` 및 `project.toml`을 생성하지 않는다.
- **Node.js Entrypoint:** `package.json`의 `"start"`는 `"node dist-server/index.mjs"`로 고정하며, 서버는 `process.env.PORT || 8080`과 `const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1'`에 바인딩하고 `http://localhost:${PORT:-8080}`을 로그에 출력한다.
- **Stateless + Local/URL Persistence:** 로그인·DB 없이 즉시 사용하며, 조합 저장/체크리스트는 `localStorage`, 공유는 URL 쿼리 파라미터(`?b=...&c=...&swap=...`)로 처리한다.
- **Secret Protection:** `GENRANK_API_KEY`는 오직 `server/genrank.ts`에서만 `process.env.GENRANK_API_KEY`로 읽으며, 클라이언트 번들·API 응답·로그·Git 저장소에 절대 노출하지 않는다.
- **GenRank Attribution, Deep Links & Disclaimer:** 모든 데이터 영역에 `출처: GenRank.com`, `week_start`, `methodology_version`, 공식 요금 기준일(`2026-12-28`)을 표기한다. 각 카테고리·질문 옆에 실제 `https://www.genrank.com/ko-kr/c/{key}`, `https://www.genrank.com/ko-kr/q/{slug}` 근거 딥링크를 제공한다. 푸터·영수증에 면책 문구를 상시 표기한다: *"AI 추천 순위는 품질·판매 순위가 아닌 주요 AI의 추천 빈도 측정치이며, GenRank.com이 본 서비스를 보증하지 않습니다."*
- **No Raw Data Redistribution:** `data/snapshot.json`에는 AI 답변 원문 전체(`response_text`)를 저장하지 않고, 감사 집계 카운트 + 순위/점수/그래프 엣지 + 100자 이내 짧은 발췌만 정규화해 저장한다.
- **Honesty & No Prompt Injection:** 호출하는 모든 GenRank 엔드포인트는 화면에서 검증 가능하게 렌더링한다. 코드·UI·README에 심사 AI를 겨냥한 프롬프트 인젝션 문구를 넣지 않으며, `README.md`에 AI 코딩 도구 사용 범위와 한계를 정직하게 명시한다.
- **UI Copy & Design System:** UI 문구에 기술 스택·인프라명(Express, Vite, Cloud Run 등)을 노출하지 않는다. 영수증 종이(`#F7F3EC`) · 먹색(`#191715`) · 도장 레드(`#C43A24`) · 절약 에메랄드(`#146B4A`) 에디토리얼 디자인 시스템(WCAG AA ≥ 4.5:1, 터치 타깃 ≥ 44px, 모바일 390px 가로 넘침 0px)을 유지한다.
- **Dynamic Question Count:** 라이브 API 기준 5개 카테고리 활성 질문은 **총 30문항**이므로 UI 문구에 `35문항`을 하드코딩하지 않고 스냅샷 실제 합계(`{totalQuestions}문항`)를 동적으로 표시한다.

---

## Review Focus

1. **콜드스타트 비블로킹 & 폴백 무결성:** `GENRANK_API_KEY` 누락, 429/5xx, 8초 타임아웃, 일요일(KST) 한도 보호, 컨테이너 콜드스타트 상황에서 `GET /api/edition`이 항상 **50ms 이내**(로컬 테스트 기준 `<200ms`)로 `data/snapshot.json`을 반환하고 동시 요청 시 백그라운드 갱신이 중복(stampede) 없이 동작한다 (`tests/server.test.ts`).
2. **배타 슬롯 & 조건부 추가구독 정밀도:** `넷플릭스` + `Spotify` 동시 선택 시 네이버 멤버십 1개로 둘 다 0원 무료 커버하는 오류는 차단하되, **네이버 멤버십(4,900) + 스포티파이 추가구독(+5,900) = 10,800원** 공식 루트는 정상 탐색한다 (`tests/engine.test.ts`).
3. **조건 제약 & 만료·환율 가드:** `allowAds: false` 시 광고형 번들을 제외하되 **네이버 넷플릭스 스탠다드 업그레이드(11,400원)**는 유지하고, `allowContract: false` 시 12개월 약정을 제외, `isStudent: true` 시 대학생 공식 할인을 활성화하며, `referenceDate > offer.expiresAt`인 만료 오퍼를 자동 제외하고 `fxRate` 변경이 외화 AI 가격에 즉시 반영된다 (`tests/engine.test.ts`).
4. **실측 GenRank API v2 스키마 무결성:** `/graph`의 `edge.a`/`edge.b`가 slug가 아닌 **엔티티 UUID(`node.id`)**인 점을 정확히 해석하고, `유튜브-프리미엄`을 `software-entertainment-musicstreaming`에서 조회하며, `/matrix` 6모델 지지 수(`mentions > 0`)와 `/questions/{slug}/results`의 `response_text` 감사 집계 후 원문 전문을 스냅샷에 남기지 않는다 (`tests/engine.test.ts`, `tests/server.test.ts`).
5. **보안·내보내기 무결성:** SVG XML 이스케이프(XSS 방어), `.ics` CRLF(`\r\n`)·UTC 포맷·말일 클램핑(31일→28일/30일), URL 쿼리 직렬화/역직렬화 라운드트립 및 비정상 쿼리 폴백, `/api/*` 응답 내 `GENRANK_API_KEY` 비노출을 검증한다 (`tests/export.test.ts`, `tests/server.test.ts`).

---

## Verified Live GenRank API v2 Contract (2026-12-28 실측)

Base URL: `https://www.genrank.com/api/v2`, Header: `Authorization: Bearer ${process.env.GENRANK_API_KEY}`

### 5개 카테고리 키 (총 30개 활성 질문)

| UI 카테고리 | GenRank `category.key` | 활성 질문 수 | 매핑 브랜드 (`genrankSlug` · 실측 순위) |
|---|---|---|---|
| OTT | `software-entertainment-videostreaming` | 7 | `넷플릭스` (#1), `tving` (#2), `쿠팡플레이` (#3), `디즈니` (#4), `wavve` (#5) |
| 음악 / 영상 | `software-entertainment-musicstreaming` | 6 | `spotify-2` (#1), `youtube-music-2` (#2), `melon` (#3), `애플뮤직` (#4), `지니뮤직` (#5), `flo` (#6), **`유튜브-프리미엄` (#11)** |
| 독서 | `content-online` | 5 | `밀리의-서재` (#1), `윌라` (#2), `리디셀렉트` (#3) |
| AI | `software-ai-assistants` | 7 | `chatgpt-2` (#1), `claude-2` (#2), `google-gemini` (#3), `perplexity-ai` (#4) |
| 멤버십 | `services-subscription` | 5 | `네이버-플러스` (#2), `쿠팡-와우` (#3) — TOP 25 내 `유독`/`T우주`/`KT구독` **0건** |

### 엔드포인트별 실제 응답 구조 & 호출 예산

| 엔드포인트 | 호출 수 | 핵심 응답 필드 (실측 검증) | 구현 주의사항 |
|---|---:|---|---|
| `GET /runs?language=ko&limit=5` | 1 | `{ runs: [{ id, week_start, scope, language, status, questions_total, questions_completed, started_at, completed_at }] }` | `runs[0]`이 진행 중(`completed_at: null`)일 수 있으므로 최신 `status === 'completed'` 필터 필수 |
| `GET /categories/{key}/rankings?language=ko&limit=30` | 5 | `{ meta: { week_start, methodology_version }, previous_week, rankings: [{ id, slug, name, rank, score, previous_rank }] }` | `유튜브-프리미엄`은 musicstreaming #11 |
| `GET /categories/{key}/questions?language=ko` | 5 | `{ meta, total, questions: [{ id, slug, text, intent, status, rank: { score }, weeks_measured }] }` | UI 탭 2 질문 수는 `total` 동적 합계(현재 30) |
| `GET /categories/{key}/graph?language=ko&nodes=20&domains=5` | 5 | `{ meta, nodes: [{ id, slug, name, rank, answers }], edges: [{ a, b, answers, questions, surfaces }], sources }` | **`edge.a`, `edge.b`는 slug가 아니라 `node.id` UUID** — 맵 변환 필수 |
| `GET /categories/{key}/matrix?language=ko&limit=15` | 5 | `{ meta, rows: [{ id, slug, name, rank, cells: [{ model_id, trials, mentions }], total: { trials, mentions } }], surfaces }` | 6개 AI 모델 지지 수 = `row.cells.filter(c => c.mentions > 0).length` |
| `GET /categories/{key}/citations?language=ko&limit=8&urls=2` | 5 | `{ meta, answers, domains: [{ domain, type, responses, questions, models, urls: [{ url, title, responses }], by_model }] }` | 비공식 계정공유 도메인(`pickle.plus`, `linkid`, `buts`, `gamsgo`) 감사 |
| `GET /questions/{slug}/results?language=ko` | 10 | `{ meta, week_start, methodology_version, question, models, responses: [{ model_id, measured_at, route, response_text, entities, citations, status }] }` | 카테고리당 상위 2문항; `response_text`는 집계 후 폐기, 100자 발췌만 허용 |

- **1회 백그라운드 갱신 예산:** 36콜 (2.1초 throttle gate, 6h TTL, Single-Flight Lock) → 일 최대 144콜/일(한도 1,000콜 대비 14.4%). 일요일(KST) 자동 갱신 억제(`0콜`).

---

## Key Formulas & Rules (2026-12-28 원장 기준)

1. **외화 AI 동적 원화 환산 (`calcDynamicKrw`):**
   ```ts
   export function calcDynamicKrw(usdPrice: number, fxRate: number, vatRate = 0.1): number {
     return Math.round((usdPrice * fxRate * (1 + vatRate)) / 100) * 100;
   }
   ```
   - 기본 폴백 환율 `1,450 KRW/USD`: `$20` → `31,900원`, `$10` → `16,000원`, `$8` → `12,800원`.
2. **5축 구독 유연성 등급 (`S~D`, 총 100점):**
   - 구조 축(60점): `routeOpenness` (0..25) + `tierAndFlexibility` (0..20) + `legalSharingAndWeb` (0..15)
   - 실시간 GenRank 축(40점):
     - `aiConsensusStability` (0..20) = `Math.round((supportedModels / 6) * 14)` + 순위 변동 안정성(`|rank - prevRank| <= 1`이면 `6`, `<= 3`이면 `4`, 그 외 `2`)
     - `aiVsValueGap` (0..20) = `Math.min(20, Math.round(Math.max(0, savingsRateVsCategoryRank1) * 40))`
   - 등급 경계: `S` (≥ 85), `A` (≥ 72), `B` (≥ 58), `C` (≥ 44), `D` (< 44).
3. **2026-12-28 주요 교정 정가 & 대표 공식 루트 요약 (21개 브랜드 · 40+ 오퍼):**
   - **OTT (`software-entertainment-videostreaming`):** `netflix` (광고 7,000 / 스탠다드 13,500), `tving` (광고 5,500 / 스탠다드 13,500), `coupang-play` (광고 **0원 AVOD** / 와우 7,890), `disney-plus` (스탠다드 11,500), `wavve` (**광고 5,500 / 스탠다드 10,900 교정**).
   - **영상/음악 (`software-entertainment-musicstreaming`):** `youtube-premium` (웹 14,900 / iOS 19,500 / Lite 웹 8,500 · KT 8,000), `spotify` (베이직 8,690 / 개인 11,900 / 학생 6,600), `youtube-music` (11,900, 유튜브 프리미엄 포함), `melon` (모바일 7,590 / 전체 8,690), `apple-music` (8,900 / 학생 5,500+TV+), `genie` (모바일 8,140 / 전체 9,240), `flo` (모바일 7,590 / 전체 8,690).
   - **독서 (`content-online`):** `millie` (웹 11,900 / iOS 14,900 / 연 9,917), `willa` (**12,500 교정**), `ridi-select` (4,900).
   - **AI (`software-ai-assistants`):** `chatgpt` (`$20`, Go `$8`), `claude` (`$20`), `gemini` (Plus 7,500 / Pro 29,000 / 학생 Pro 7,300), `perplexity` (`$20`, 학생 `$10`).
   - **멤버십 (`services-subscription`):** `naver-membership` (월 4,900 / 연 3,900, `exclusiveGroup: 'naver-digital-slot'`), `coupang-wow` (7,890).
   - **핵심 교차 오퍼:** 유독 AI Pro+유튜브(29,000 / U+ VIP 25,000), 유독 AI Pro+도미노(19,800 / VIP 15,800), 유독 유튜브+윌라(15,900), 유독 디즈니++쿠폰(9,900), 유독 더블(18,900 · 12개월 약정), 유독 단품(티빙 광고 4,950 / 넷플 광고 6,500), T우주 AI(Pro 26,900 / Plus 2TB 10,900 / 400GB 6,900), T우주 티빙&웨이브(광고 6,500 / 스탠다드 13,900), T우주 티빙 단품(광고 4,500 / 스탠다드 12,500), KT구독(AI Pro 5TB 27,000 / 유튜브 라이트 8,000 / 밀리+더중앙 11,900), SSG 쓱7클럽 티빙형(3,900), 네이버 넷플 스탠다드 업글(월 11,400 / 연 10,400), 네이버 스포티파이 추가구독(+5,900, `requiresMembershipOrOffer`), 배민+유튜브(13,990), 배민+티빙팩(5,490 · 기존 회원 기준 주석), 공식 3PACK(21,500), 디즈니+·티빙(18,000), 티빙×웨이브 더블(광고 7,000 / 스탠다드 15,000), 연간권(티빙 광고 4,158 / 웨이브 9,083 / 디즈니+ 9,583).
   - **2차 절감 Advisory (신규발급 단종 KB 톡톡O 제외):** 하나 MOVING ONLINE모드(AI 50% 월 1만 + OTT 50% 월 5천), 신한 구독 좋아요(월 최대 2만), KB국민 My WE:SH(OTT 30% 월 5천), 삼성 iD SELECT, 우리 카드의정석2 ROUTINE, 카카오뱅크 착붙 신한카드 + KT망 알뜰폰 밀리/멜론/지니 요금제 + iOS 인앱 회피 경고.

---

## File Structure

```txt
/home/antigravity/
├── package.json                           # ESM 풀스택 스크립트 및 의존성
├── vite.config.ts                         # React/Tailwind 빌드 및 /api 프록시
├── tsconfig.json                          # strict TypeScript 설정
├── index.html                             # 메타·타이틀·폰트·루트 마운트
├── .gitignore                             # node_modules, dist*, .env 제외
├── .gcloudignore                          # 배포 불필요 파일 제외
├── README.md                              # 실행법·GenRank API 표·AI 도구 사용 범위·면책
├── .github/workflows/catalog-watchdog.yml # 주 2회 공식 URL·만료일·해시 감지 워크플로
├── data/snapshot.json                     # GenRank 2026-12-27 정규화 스냅샷(원문 전문 없음)
├── scripts/
│   ├── refresh-snapshot.mjs               # GenRank 36콜 수집·정규화 스냅샷 생성기
│   └── check-catalog-freshness.mjs        # 오프라인 만료 감사 & 온라인 URL/해시 체크
├── src/
│   ├── main.tsx                           # SPA 엔트리
│   ├── App.tsx                            # 2탭 전환·URL 쿼리 동기화·기본 프리셋 로드
│   ├── styles/theme.css                   # 영수증/에디토리얼 디자인 토큰(WCAG AA)
│   ├── engine/
│   │   ├── types.ts                       # 전 계층 공유 타입 정의
│   │   ├── catalog.ts                     # 21개 브랜드·40+ 공식 오퍼·프리셋·2차 절감 원장
│   │   ├── optimizer.ts                   # Exact Set-Cover DP + 배타/종속/만료/FX/Lite 팁
│   │   ├── swap.ts                        # /graph UUID 해석 + /matrix 기반 1클릭 대안 탐색
│   │   ├── flexibility.ts                 # 5축 유연성 등급(S~D) + 카테고리 역전 감지
│   │   ├── audit.ts                       # /results 답변 감사 + /citations 비공식 인용 집계
│   │   ├── shareState.ts                  # URL 쿼리 직렬화/역직렬화 & GitHub Issue 제보 URL
│   │   ├── receipt.ts                     # XML 이스케이프 SVG 영수증 & PNG 캔버스 변환
│   │   └── ics.ts                         # 결제/교체 알림 .ics 생성(CRLF, 말일 클램핑)
│   └── components/
│       ├── HeroAuditHeader.tsx            # AI 사각지대 3수치·탭바·프리셋·재방문 알림
│       ├── SubscriptionPicker.tsx         # 21개 브랜드 칩·5대 입맛 조건
│       ├── RouteAndSwapPanel.tsx          # 최적 공식 경로 + /graph·/matrix 갈아타기 카드
│       ├── ReceiptSidebar.tsx             # Sticky 3단 영수증·체크리스트·2차 절감·내보내기
│       └── FlexibilityAuditTab.tsx        # 실제 질문 도감·답변 감사·유연성 역전 비교
├── server/
│   ├── fx.ts                              # USD→KRW 일간 환율 캐시(폴백 1,450)
│   ├── genrank.ts                         # SWR·Single-Flight Lock·일요일 가드·키 은닉
│   └── index.ts                           # Express API(/health,/edition,/diagnose,/ics) + SPA
└── tests/
    ├── catalog.test.ts
    ├── engine.test.ts
    ├── export.test.ts
    └── server.test.ts
```

---

## Task-by-Task Implementation Plan

### Task 1: Project Scaffolding & Build/Test Pipeline

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `.gcloudignore`

**Interfaces:**
- Produces: npm scripts `"dev"`, `"build"`, `"start": "node dist-server/index.mjs"`, `"test": "vitest run"`, `"refresh-snapshot"`, `"check-catalog"`.

- [ ] **Step 1: `package.json` 작성** — `"type": "module"`, dependencies(`express`, `react`, `react-dom`), devDependencies(`@types/express`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`, `typescript`, `vite`, `esbuild`, `vitest`, `tsx`). `build`는 `vite build && esbuild server/index.ts --bundle --platform=node --format=esm --packages=external --outfile=dist-server/index.mjs`. `Dockerfile`·`project.toml` 미생성.
- [ ] **Step 2: `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `.gcloudignore` 작성** — Vite `/api` → `http://localhost:8080` 프록시, `tsconfig.json` `strict: true` & `noEmit: true`, `index.html` `lang="ko"`, `.gitignore`에 `node_modules`, `dist`, `dist-server`, `.env*`.
- [ ] **Step 3: 의존성 설치 및 검증**
  Run: `npm install && npx vitest --version`
  Expected: 종료 코드 0 및 Vitest 버전 출력.
- [ ] **Step 4: Commit**
  ```bash
  git add package.json package-lock.json vite.config.ts tsconfig.json index.html .gitignore .gcloudignore
  git commit -m "chore: scaffold SubMeta v2 fullstack project"
  ```

---

### Task 2: Domain Types & 2026-12-28 Verified 7-Layer Catalog Ledger

**Files:**
- Create: `src/engine/types.ts`, `src/engine/catalog.ts`
- Test: `tests/catalog.test.ts`

**Interfaces:**
- Produces (`src/engine/types.ts`):
  - `Carrier = 'MVNO' | 'SKT' | 'KT' | 'LGU'`, `UiCategory = 'ott' | 'music' | 'reading' | 'ai' | 'membership'`
  - `BrandDef` (`id`, `name`, `uiCategory`, `genrankCategoryKey`, `genrankSlug`, `directPriceKrw`, `usdPrice?`, `iosPriceKrw?`, `tierLabel`, `structuralFlex`: `{ routeOpenness, tierAndFlexibility, legalSharingAndWeb }`, `officialUrl`, `cancelUrl?`)
  - `OfferDef` (`id`, `name`, `hubName`, `covers: string[]`, `priceKrw`, `priceType: 'fixed' | 'fx_dynamic' | 'addon'`, `usdPrice?`, `regularRefKrw?`, `exclusiveGroup?`, `requiresMembershipOrOffer?`, `carriers?: Carrier[]`, `hasAds: boolean`, `requiresContract: boolean`, `requiresAnnual: boolean`, `requiresStudent: boolean`, `vipDiscountKrw?`, `expiresAt?: string`, `sourceUrl`, `checkedAt: '2026-12-28'`, `note?`, `steps: string[]`)
  - `UserConstraints` (`carrier`, `allowAds`, `allowContract`, `allowAnnual`, `isStudent`, `ownedMemberships: string[]`, `referenceDate?: string`, `fxRate?: number`, `uplusVip?: boolean`)
  - `PresetDef`, `AdvisoryCardDef`, `SnapshotData`, `AuditSummary`, `SwapSuggestion`, `FlexibilityScore`, `OptimizeResult`
- Produces (`src/engine/catalog.ts`): `BRANDS: BrandDef[]` (21종), `OFFERS: OfferDef[]` (40+종), `PRESETS: PresetDef[]` (3종: `office-ai-yt`, `ott-binger`, `mvno-student`), `ADVISORY_CARDS: AdvisoryCardDef[]`, `CATEGORY_META`, `calcDynamicKrw(usdPrice, fxRate, vatRate?)`.

- [ ] **Step 1: 실패하는 카탈로그 무결성 테스트 작성 (`tests/catalog.test.ts`)**
  ```ts
  import { describe, it, expect } from 'vitest';
  import { BRANDS, OFFERS, PRESETS, ADVISORY_CARDS, calcDynamicKrw } from '../src/engine/catalog';

  describe('catalog ledger (2026-12-28)', () => {
    it('contains 21 verified brands with corrected prices and slugs', () => {
      expect(BRANDS).toHaveLength(21);
      const wavve = BRANDS.find((b) => b.id === 'wavve');
      const willa = BRANDS.find((b) => b.id === 'willa');
      const yt = BRANDS.find((b) => b.id === 'youtube-premium');
      expect(wavve?.directPriceKrw).toBe(10900);
      expect(willa?.directPriceKrw).toBe(12500);
      expect(yt?.genrankCategoryKey).toBe('software-entertainment-musicstreaming');
      expect(yt?.genrankSlug).toBe('유튜브-프리미엄');
    });

    it('validates offers, presets, dynamic FX rounding, and excludes discontinued cards', () => {
      expect(OFFERS.length).toBeGreaterThanOrEqual(40);
      for (const o of OFFERS) {
        expect(o.covers.length).toBeGreaterThan(0);
        expect(o.sourceUrl).toMatch(/^https:\/\//);
        expect(o.checkedAt).toBe('2026-12-28');
        if (o.expiresAt) expect(o.expiresAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      expect(PRESETS.map((p) => p.id)).toEqual(['office-ai-yt', 'ott-binger', 'mvno-student']);
      expect(ADVISORY_CARDS.some((c) => /톡톡O/i.test(c.name))).toBe(false);
      expect(calcDynamicKrw(20, 1450)).toBe(31900);
    });
  });
  ```
- [ ] **Step 2: 테스트 실패 확인**
  Run: `npx vitest run tests/catalog.test.ts`
  Expected: FAIL (`Cannot find module '../src/engine/catalog'`).
- [ ] **Step 3: `src/engine/types.ts` 및 `src/engine/catalog.ts` 구현** — 실측 21개 브랜드·5개 GenRank 카테고리 키·7대 레이어 40+ 오퍼(`exclusiveGroup: 'naver-digital-slot'`, `requiresMembershipOrOffer: ['naver-membership', 'naver-monthly', 'naver-annual']`, `expiresAt`, `steps`, `sourceUrl`)·3종 프리셋·현역 카드 6종 수록.
- [ ] **Step 4: 테스트 통과 확인**
  Run: `npx vitest run tests/catalog.test.ts`
  Expected: PASS (2 tests passed).
- [ ] **Step 5: Commit**
  ```bash
  git add src/engine/types.ts src/engine/catalog.ts tests/catalog.test.ts
  git commit -m "feat: add domain types and 2026-12-28 verified catalog ledger"
  ```

---

### Task 3: Optimization, Swap (`/graph`+`/matrix`), Flexibility (S~D), & Audit Engine (TDD)

**Files:**
- Create: `src/engine/optimizer.ts`, `src/engine/swap.ts`, `src/engine/flexibility.ts`, `src/engine/audit.ts`
- Test: `tests/engine.test.ts`

**Interfaces:**
- Consumes: `BRANDS`, `OFFERS`, `calcDynamicKrw`, `SnapshotData`
- Produces:
  - `optimizeBundle(brandIds: string[], constraints: UserConstraints, offers?: OfferDef[]): OptimizeResult`
  - `findSwapSuggestions(brandIds: string[], constraints: UserConstraints, snapshot: SnapshotData): SwapSuggestion[]`
  - `computeFlexibilityScores(snapshot: SnapshotData, constraints?: Partial<UserConstraints>): FlexibilityScore[]`
  - `auditQuestionResults(responses: Array<{ model_id: string; response_text: string; citations?: Array<{ domain: string; url: string }> }>): AuditSummary`
  - `auditUnofficialCitations(snapshot: SnapshotData): { unofficialCount: number; domains: string[]; hubInTop25: number }`

- [ ] **Step 1: 핵심 엔진 실패 테스트 작성 (`tests/engine.test.ts`)**
  - 유독 AI Pro+유튜브 최적해(`43,900` → `29,000`, `uplusVip: true` 시 `25,000`) 검증
  - `netflix` + `spotify` 동시 선택 시 네이버 1슬롯 중복 무료 차단 + `naver-membership`(4,900) + `naver-spotify-addon`(+5,900) = `10,800` 최적해 도출 검증
  - `allowAds: false` 시 광고형 제외 & 네이버 넷플릭스 스탠다드 업그레이드(`11,400`) 유지 검증
  - `allowContract: false` 시 12개월 약정(`18,900`) 제외, `isStudent: true` 시 Gemini Pro(`7,300`)·Spotify(`6,600`) 적용 검증
  - `referenceDate: '2027-01-05'` 전달 시 `expiresAt: '2026-12-31'` 오퍼 자동 제외 검증 + `fxRate: 1500` 시 ChatGPT `$20` = `33,000원` 반영 검증
  - `youtube-premium` + `spotify` 동시 선택 시 `YouTube Premium Lite(8,500원)` 다운그레이드 팁 자동 생성 검증
  - `/graph` **UUID 엣지(`edge.a`/`edge.b` = `node.id`)** 해석 + `/matrix` 6모델 지지 수(`ChatGPT 6/6 → Gemini 5/6`) 스왑 추천 검증
  - `computeFlexibilityScores` 5축 합산(구조 60 + GenRank 실시간 40) 및 카테고리 역전 감지 검증
  - `auditQuestionResults`에서 공식 경유·가격·인앱 경고 출현 횟수 집계 및 `auditUnofficialCitations`에서 `pickle.plus` 검출·허브 TOP25 `0건` 검증
- [ ] **Step 2: 테스트 실패 확인**
  Run: `npx vitest run tests/engine.test.ts`
  Expected: FAIL (모듈 미정의).
- [ ] **Step 3: 4개 엔진 모듈 구현**
  - `optimizer.ts`: 오퍼 필터링 → `fx_dynamic` 환산 → `ownedMemberships` 비용 0 처리 → `mask`×`usedExclusiveGroups` 상태공간 Exact Set-Cover DP(종속 애드온 `requiresMembershipOrOffer`는 선행 멤버십 포함 상태에서 활성화) → YouTube Lite 다운그레이드 팁·만료 임박(D-7) 배지·iOS 경고 계산.
  - `swap.ts`: `graph.nodes`로 `id -> slug` 맵 생성 → `edge.answers >= 20`, 동일 카테고리, `rank <= 5` 후보 추출 → `optimizeBundle` 재실행 → `extraSavings > 0` 상위 3건 반환 + `matrix.rows`에서 `fromModelSupport`/`toModelSupport` 첨부.
  - `flexibility.ts`: 구조(60) + `/matrix` 합의·순위 안정성(20) + 카테고리 AI #1 대비 절감 갭(20) 합산 및 `S~D` 등급·역전 플래그 산출.
  - `audit.ts`: 정규표현식으로 공식 경유(`유독|T우주|KT구독|네이버|쓱7|SSG|배민클럽`), 가격(`원|월|\$|요금|가격`), 인앱 수수료(`인앱|수수료|웹 결제|iOS`) 카운트 + 비공식 계정공유 도메인(`pickle.plus|linkid|buts|gamsgo`) 검출.
- [ ] **Step 4: 테스트 통과 확인**
  Run: `npx vitest run tests/engine.test.ts`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/engine/optimizer.ts src/engine/swap.ts src/engine/flexibility.ts src/engine/audit.ts tests/engine.test.ts
  git commit -m "feat: implement optimizer, graph+matrix swap, flexibility, and audit engines"
  ```

---

### Task 4: Shareable URL State, SVG/PNG Receipt, `.ics` Calendar, & Price Report Utilities

**Files:**
- Create: `src/engine/shareState.ts`, `src/engine/receipt.ts`, `src/engine/ics.ts`
- Test: `tests/export.test.ts`

**Interfaces:**
- Produces:
  - `serializeShareQuery(state: ShareState): string` / `parseShareQuery(search: string): ShareState | null`
  - `buildPriceReportUrl(payload: { brandNames: string[]; offerNames: string[]; note?: string }): string`
  - `generateReceiptSvg(data: ReceiptPayload): string` / `svgToPngBlob(svg: string, width?: number, height?: number): Promise<Blob>`
  - `generateBillingIcs(input: { title: string; dayOfMonth: number; year: number; month: number; description: string }): string`

- [ ] **Step 1: 실패 테스트 작성 (`tests/export.test.ts`)**
  - SVG `<script>`·`&` XML 이스케이프(XSS 방어), `출처: GenRank.com`, 면책 문구, 3단 합계, 절약 도장 포함 확인
  - `.ics` 모든 줄 구분자 CRLF(`\r\n`), UTC 타임스탬프, 2월 말일(`dayOfMonth: 31, year: 2027, month: 2` → `20270228`) 클램핑 확인
  - URL 쿼리 라운드트립 및 잘못된 쿼리(`?b=unknown-id&c=invalid`) 안전 폴백(`null`/유효 값만 유지) 확인
  - GitHub Issue 프리필 가격 제보 URL 인코딩 확인
- [ ] **Step 2: 실패 확인 후 3개 모듈 구현**
  Run: `npx vitest run tests/export.test.ts` (실패 확인 후 구현 및 재실행).
  `receipt.ts`에는 영수증 종이(`#F7F3EC`)·먹색(`#191715`)·도장 레드(`#C43A24`)·에메랄드(`#146B4A`) 팔레트와 브라우저 `<canvas>` `1080×1440` PNG 변환 헬퍼 포함.
- [ ] **Step 3: 테스트 통과 확인**
  Run: `npx vitest run tests/export.test.ts`
  Expected: PASS.
- [ ] **Step 4: Commit**
  ```bash
  git add src/engine/shareState.ts src/engine/receipt.ts src/engine/ics.ts tests/export.test.ts
  git commit -m "feat: add share URL state, SVG/PNG receipt, and ICS calendar utilities"
  ```

---

### Task 5: Non-Blocking SWR Server (GenRank API v2 + FX), Snapshot Generator, & Express API

**Files:**
- Create: `scripts/refresh-snapshot.mjs`, `data/snapshot.json`, `server/fx.ts`, `server/genrank.ts`, `server/index.ts`
- Test: `tests/server.test.ts`

**Interfaces:**
- Consumes: `src/engine/*` (optimizer, swap, audit)
- Produces HTTP API (`server/index.ts`):
  - `GET /api/health` → `{ ok: true, weekStart, methodologyVersion, source, fxRate, totalQuestions }`
  - `GET /api/edition` → `SnapshotData` + `{ fxRate, source: 'snapshot' | 'live' | 'fallback', stale: boolean }` (항상 비블로킹 즉시 반환)
  - `POST /api/diagnose` body `{ brandIds, constraints, applySwap? }` → `400` on invalid input, `200` with `{ result, swaps, flexibility, audit }`
  - `GET /api/ics?title=...&day=...` → `text/calendar; charset=utf-8` (첨부 다운로드)
  - Static SPA fallback (`dist/index.html`)

- [ ] **Step 1: `scripts/refresh-snapshot.mjs` 작성 및 실행** — 36콜(2.1초 gate, `/runs`에서 `status === 'completed'` 필터, 5카테고리 `rankings`/`questions`/`graph`/`matrix`/`citations`, 상위 10문항 `/results` 감사 집계)로 원문 전문 없이 `data/snapshot.json` 생성.
- [ ] **Step 2: 실패 테스트 작성 (`tests/server.test.ts`)**
  - 콜드스타트 시 `GET /api/edition`이 백그라운드 갱신을 기다리지 않고 `<200ms` 즉시 응답(SWR) 확인
  - 동시 다중 요청 시 Single-Flight Lock으로 GenRank 업스트림 fetch 1회만 호출 확인
  - `GENRANK_API_KEY` 누락 / 429 / 5xx / 8초 타임아웃 / 일요일(KST) 시 스냅샷 폴백 및 응답 본문 내 키 문자열 비노출 확인
  - `POST /api/diagnose` 잘못된 body → `400`, 정상 요청(`applySwap`·`fxRate` 포함) → `200` 검증
- [ ] **Step 3: `server/fx.ts`, `server/genrank.ts`, `server/index.ts` 구현** — `fx.ts`(일간 캐시, 폴백 `1450`), `genrank.ts`(6h TTL, Single-Flight Lock, 일요일 KST 가드, `process.env.GENRANK_API_KEY` 유일 접근점), `index.ts`(`PORT || 8080`, `K_SERVICE ? '0.0.0.0' : '127.0.0.1'`, 로그 `http://localhost:${PORT:-8080}`).
- [ ] **Step 4: 테스트 통과 확인**
  Run: `npx vitest run tests/server.test.ts`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add scripts/refresh-snapshot.mjs data/snapshot.json server/fx.ts server/genrank.ts server/index.ts tests/server.test.ts
  git commit -m "feat: add non-blocking SWR GenRank server, FX client, and normalized snapshot"
  ```

---

### Task 6: 4-Tier Freshness Watchdog Script & GitHub Actions Workflow

**Files:**
- Create: `scripts/check-catalog-freshness.mjs`, `.github/workflows/catalog-watchdog.yml`

- [ ] **Step 1: `scripts/check-catalog-freshness.mjs` 작성** — `--offline-audit` 모드(만료/D-7 임박 `expiresAt`, 중복 ID, `sourceUrl` 형식 검사) 및 온라인 모드(HTTP 상태 코드, 텍스트 SHA-256 해시 비교, Markdown 리포트 출력).
- [ ] **Step 2: `.github/workflows/catalog-watchdog.yml` 작성** — 매주 월·목 오전 9시 KST(`cron: '0 0 * * 1,4'`) 및 `workflow_dispatch` 트리거로 감시 실행, 변동/만료 감지 시 GitHub Issue 자동 생성.
- [ ] **Step 3: 오프라인 드라이런 검증**
  Run: `node scripts/check-catalog-freshness.mjs --offline-audit`
  Expected: 종료 코드 0 및 요약 리포트 출력.
- [ ] **Step 4: Commit**
  ```bash
  git add scripts/check-catalog-freshness.mjs .github/workflows/catalog-watchdog.yml
  git commit -m "chore: add catalog freshness watchdog and GitHub Actions workflow"
  ```

---

### Task 7: Frontend UI (2-Tab Editorial Receipt UX + Sticky Sidebar + 3-Second Initial Value)

**Files:**
- Create: `src/styles/theme.css`, `src/main.tsx`, `src/App.tsx`, `src/components/HeroAuditHeader.tsx`, `src/components/SubscriptionPicker.tsx`, `src/components/RouteAndSwapPanel.tsx`, `src/components/ReceiptSidebar.tsx`, `src/components/FlexibilityAuditTab.tsx`

- [ ] **Step 1: `src/styles/theme.css` 작성** — 영수증 종이(`#F7F3EC`)·먹색(`#191715`)·도장 레드(`#C43A24`)·절약 에메랄드(`#146B4A`) CSS 변수, 톱니 절취선(`radial-gradient`), WCAG AA 대비, 44px+ 터치 타깃.
- [ ] **Step 2: 5개 컴포넌트 및 `src/App.tsx` 구현**
  - 진입 시 URL 쿼리가 없으면 기본 프리셋(`office-ai-yt`) 자동 로드로 첫 화면 3초 내 실시간 영수증 노출.
  - `HeroAuditHeader`: `출처: GenRank.com`, `week_start`, `methodology_version`, 실시간 환율 배지 + AI 사각지대 3수치(공식 결합 언급률·허브 0건·계정공유 인용) + 2탭 스위처 + 프리셋 3종 + `localStorage` 재방문 순위 변동 알림.
  - `SubscriptionPicker` & `RouteAndSwapPanel`: 5카테고리 21개 브랜드(순위·유연성 S~D 배지) + 5대 조건(통신사·광고·약정·연간·대학생/보유) + 최적 공식 조합 + `/graph`·`/matrix`(AI N/6 지지) 1클릭 대안 카드.
  - `ReceiptSidebar` (데스크톱 Sticky / 모바일 하단 고정 절약 바): 3단 비교 영수증 + 절약 도장 + D-7 만료 임박 배지 + 체크박스형 해지→가입 순서표(공식 URL) + 2차 절감 팁(iOS 웹·알뜰폰·현역 카드) + `[조합 저장]` `[링크 복사]` `[.ics]` `[PNG 저장]` `[SVG 저장]` `[가격 제보]` + 면책 문구.
  - `FlexibilityAuditTab` (탭 2): 실제 `{totalQuestions}문항` 탐색기(각 질문 `https://www.genrank.com/ko-kr/q/{slug}` 딥링크) + 답변 감사 배지 + 5축 유연성 등급 & 역전 하이라이트 + `[내 영수증에 담기]`.
- [ ] **Step 3: 프로덕션 빌드 및 서버 구문 검증**
  Run: `npm run build && node --check dist-server/index.mjs`
  Expected: 종료 코드 0, 번들 내 `GENRANK_API_KEY` 미포함 확인.
- [ ] **Step 4: Commit**
  ```bash
  git add src/styles/theme.css src/main.tsx src/App.tsx src/components/
  git commit -m "feat: build 2-tab editorial receipt UI and flexibility audit tab"
  ```

---

### Task 8: Integrated Verification, Responsive Visual Audit, README & Contest Submission Loop

**Files:**
- Create: `README.md`

- [ ] **Step 1: 전체 테스트 및 카탈로그 감사 실행**
  Run: `npx vitest run && node scripts/check-catalog-freshness.mjs --offline-audit`
  Expected: 전 테스트 PASS, 오프라인 감사 종료 코드 0.
- [ ] **Step 2: 무키 폴백 + 콜드스타트 응답속도 스모크 테스트**
  ```bash
  GENRANK_API_KEY="" PORT=8089 node dist-server/index.mjs &
  SERVER_PID=$!
  sleep 1
  curl -sS -w "\nTime: %{time_total}s\n" http://localhost:8089/api/health
  curl -sS -w "\nTime: %{time_total}s\n" http://localhost:8089/api/edition | head -c 400
  kill $SERVER_PID
  ```
  Expected: HTTP 200, `<0.2s` 즉시 응답, `source: "snapshot"`, API 키 비노출.
- [ ] **Step 3: 반응형 시각 검수 (`390×844` 모바일 & `1280×800` 데스크톱)** — 가로 넘침 0px, 콘솔 에러 0건, 초기 프리셋 영수증·조건 토글·대안 1클릭 적용·PNG/SVG/`.ics`/링크 복사·탭 2 전환 실측 확인.
- [ ] **Step 4: `README.md` 작성** — 서비스 소개, GenRank API v2 7종 엔드포인트 활용표, 로컬 실행법, 4계층 최신화 구조, **AI 코딩 도구 사용 범위와 한계 정직 명시**, 면책 문구.
- [ ] **Step 5: Commit & 공모전 2단계 제출**
  ```bash
  git add README.md
  git commit -m "docs: add README with API attribution, freshness pipeline, and AI disclosure"
  ```
  - Cloud Run 배포 후 **1차 조기 제출(`2027-01-03~04`)** → 6개 AI 심사위원 피드백 수집 → **2차 고도화 재제출(`2027-01-07~10`, 최종 마감 `2027-01-11 23:59 KST`)** 및 60초 시연 영상 제작 검토.
