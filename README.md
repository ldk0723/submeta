# 구독메타 (SubMeta)

> AI가 추천한 구독을 그대로 결제할 때 매달 더 내는 'AI 추천세'를 GenRank 주간 데이터로 실측하고, 10초 만에 한국 공식 최저 결합 경로와 해지·가입 일정을 뽑아주는 도구

월말 카드 명세서에서 구독료만 6~7만 원 나온 걸 보고 AI에게 '구독료 아끼는 법'을 물어본 직후, 실제 결제 수단을 바꾸기 전 3분 동안 여는 서비스입니다. GenRank.com API v2 주간 추천 데이터(`2026-12-27`, `methodology v7.3`)와 **2026년 12월 한국 공식 절약 루트 원장**(5개 분야 · 21개 브랜드 · 63개 오퍼)을 결합해 SSR HTML과 인터랙티브 계산기로 제공합니다.

> *AI 추천 순위는 품질·판매 순위가 아닌 주요 AI의 추천 빈도 측정치이며, GenRank.com이 본 서비스를 보증하지 않습니다.*

---

## v4.0 핵심 기능

1. **AI 추천세 비교 & 6개 AI 모델 전환 (`AiTaxHero`)**
   - `6모델 통합 1위`와 개별 6개 모델(`GPT`, `Claude`, `Gemini`, `Google AI 요약`, `네이버 AI 요약`, `네이버 AI 모드`) 등 총 7개 탭을 전환하며, 각 모델이 1위로 꼽은 핵심 4분야(AI·OTT·음악·독서)를 웹 정가(및 앱스토어 인앱 결제 차액)로 직구독할 때와 공식 결합 경로·동급 대안 1건 교체 시 청구액을 즉시 대조합니다.
2. **GenRank 4대 실측 발견 (`GenRankDiscoveries`)**
   - **비멤버십 문항 공식 결합 경로 언급률:** 멤버십을 직접 묻지 않은 응답 48건 중 공식 경유 언급 3건(**6.3%**), 앱스토어 결제 주의 언급 6건. (전체 감사 응답 60건 기준 공식 경유 25% · 가격 언급 58% · 인앱 경고 10%)
   - **공식 결합 허브 상위 25위 진입 건수:** 멤버십 상위 25위 내 통신사·포털 공식 허브(`유독`·`T우주`·`KT구독`) 진입 **0건**.
   - **비공식 계정공유 중개 도메인 인용:** 응답 인용 내 비공식 도메인(`pickle.plus`) **3건** 검출.
   - **모델 간 추천 격차 상위 3종:** 6개 모델별 언급률 편차(`%p`)와 모델별 표본 수(`mentions/trials`)를 나란히 공개합니다.
3. **즉시 진단 워크스페이스 (Exact Set-Cover DP)**
   - 5개 카테고리 21개 브랜드와 63개 공식 오퍼(유독 · T우주 · KT구독 · SSG 쓱7클럽 · 네이버 멤버십 슬롯/무광고 업그레이드/스포티파이 추가구독 · 배민클럽 · 쿠팡플레이 AVOD 0원 · 공식 3PACK/더블 · 연간권 · 대학생 할인)를 실시간 최적화합니다.
   - 네이버 디지털 슬롯 배타 제약(`exclusiveGroup`), 스포티파이 추가구독(+5,900원) 종속 조건(`requiresMembershipOrOffer`), 만료 가드(`expiresAt`), 일간 USD→KRW 환율(부가세 10% 포함)을 정확히 반영합니다.
   - GenRank `/graph` 동반언급 엣지(UUID `node.id` 해석)와 `/matrix` 모델 지지 수를 결합한 **1클릭 동급 대안 스왑**, **5축 구독 유연성 등급(S~D)**을 제공합니다.
4. **3단 영수증 & 공유/알림 (`ReceiptSidebar`)**
   - URL 쿼리 공유, 브라우저 조합 저장(`localStorage`), 체크박스형 해지→가입 체크리스트, 2차 절감 팁(iOS 웹 전환 · 알뜰폰 요금제 · 현역 추천 카드 6종), SVG/PNG(1080×1440) 영수증 저장, `.ics` 결제 점검 캘린더(CRLF/말일 클램핑), GitHub Issue 10초 가격 제보를 지원합니다.
5. **API 상태·오류 UI (`DataStatusBanner`)**
   - `loading` · `slow` · `error` · `fallback` 상태를 상단 배너(`role="status"` / `role="alert"`)와 재시도 버튼으로 명확히 알리고, 현재 데이터 출처(`최신 동기화본` / `정기 스냅샷` / `기기 저장본`), 측정 주, GenRank 원본 링크, 주간 순위 변동 칩(상위 6개)을 표시합니다.

---

## 공개 URL 구조 (SSR · SEO · OG)

모든 공개 HTML 경로는 Express SSR(`src/entry-server.tsx`)로 메타 태그·JSON-LD·초기 상태(`__SUBMETA_STATE__`)를 포함해 렌더링됩니다.

| 경로 | HTTP | 설명 |
| --- | --- | --- |
| `/` | 200 | 홈 — 히어로 → 2단 진단 워크스페이스·Sticky 영수증 → GenRank 4대 실측 발견 → 도감 색인·보조 도구 |
| `/categories` | 200 | 구독 분야 5개 · 질문 36개 AI 추천 감사 색인 |
| `/categories/:key` | 200 | 분야별 브랜드 순위, 모델 언급 매트릭스, 인용 도메인, 질문 목록 |
| `/brands` | 200 | 구독 브랜드 21종 직구독 정가·공식 최저가·AI 순위 비교 도감 |
| `/brands/:id` | 200 | 브랜드별 공식 결합 경로, 모델 지지 수, iOS 인앱 차액, 대안 비교 |
| `/questions` | 200 | GenRank 측정 질문 36개 응답 감사 목록 |
| `/questions/:slug` | 200 | 문항별 공식 경유·가격·인앱 경고 언급률 및 비공식 도메인 감사 로그 |
| `/tools/budget` | 200 | 월 예산별 공식 구독 조합 탐색기 |
| `/tools/benefits` | 200 | 통신사·멤버십 숨은 혜택 대조표 |
| `/tools/split` | 200 | 가족·공식 추가회원 정산 계산기 |
| `/robots.txt` | 200 | 크롤링 허용 규칙(`/api/` 제외) 및 `Sitemap:` 절대 URL 안내 |
| `/sitemap.xml` | 200 | 총 **69개 URL** (`/`·색인·도구 7 + 분야 5 + 브랜드 21 + 질문 36), `lastmod`는 `weekStart` 기준 |
| `/og.png` | 200 | 홈 동적 OG 이미지 PNG (1200×630) |
| `/og/:kind/:slug.png` | 200 | 개별 동적 OG 이미지 PNG (`kind`: `brand` · `category` · `question` · `tool`) |

### 정규 URL 리다이렉트 & 404 복구

- **301 리다이렉트 (`src/router.ts` · `resolveRedirect`):**
  - `/?view=budget|benefits|split` → `/tools/budget|benefits|split` (나머지 쿼리 파라미터 보존)
  - `/?view=picker|routes|swap|receipt` → `/` (나머지 쿼리 파라미터 보존)
  - `/brands/<genrankSlug 또는 한글 브랜드명 또는 대소문자 혼용 id>` → `/brands/<정규 id>` (쿼리 파라미터 보존)
- **HTTP 404 복구:** 존재하지 않는 경로·미등록 슬러그·비정상 퍼센트 인코딩은 HTTP `404` 상태 코드, `<meta name="robots" content="noindex">`, `Cache-Control: no-store`로 응답하며, 홈(`/`) · 분야(`/categories`) · 브랜드(`/brands`) · 질문(`/questions`) 및 GenRank 원본 링크 복구 화면(`NotFoundPage`)을 렌더링합니다.
- **서버 API:** `/api/health`, `/api/catalog`, `/api/edition`, `/api/diagnose`, `/api/ics` (브라우저 잡음 방지용 `/favicon.ico`는 `204`).

---

## GenRank API v2 활용 표 (1회 갱신 = 36콜)

| 엔드포인트 | 호출 수 | 활용 목적 |
| --- | ---: | --- |
| `GET /runs?language=ko&limit=5` | 1 | 최신 완료 회차(`status === 'completed'`)의 `week_start` 확인 |
| `GET /categories/{key}/rankings?language=ko&limit=30` | 5 | 21개 브랜드 순위·점수·전주 변동 및 멤버십 TOP 25 허브 진입 감사 |
| `GET /categories/{key}/questions?language=ko` | 5 | 카테고리별 실제 측정 질문·slug 목록 수집 (UI 동적 합계 표시) |
| `GET /categories/{key}/graph?language=ko&nodes=20&domains=5` | 5 | `node.id` UUID → `slug` 매핑 기반 동반언급 대안 추천 |
| `GET /categories/{key}/matrix?language=ko&limit=15` | 5 | 6개 AI 모델 지지 합의 수(`N/6`) 시각화 및 유연성 채점 |
| `GET /categories/{key}/citations?language=ko&limit=8&urls=2` | 5 | 비공식 계정공유 도메인(`pickle.plus`, `linkid`, `buts`, `gamsgo`) 인용 검출 |
| `GET /questions/{slug}/results?language=ko` | 10 | 카테고리별 상위 2문항 답변 집계 감사 (**원문 전문 미저장**, 100자 발췌 이내) |

- **SWR 캐싱 & 보안:** 컨테이너 콜드스타트 시 `data/snapshot.json`을 즉시 반환하고, 백그라운드 Single-Flight Lock으로 6시간 TTL(일요일 KST 억제, 2.1초 간격, 8초 타임아웃) 갱신을 수행합니다. `GENRANK_API_KEY`는 런타임 서버 코드 중 오직 `server/genrank.ts`에서만 읽으며(수동 CLI 스크립트 `scripts/refresh-snapshot.mjs` 별도 사용) 클라이언트 번들·응답·로그·Git에 노출하지 않습니다.

---

## 환경 변수

| 변수명 | 범위 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `GENRANK_API_KEY` | 서버 전용 | 없음 | GenRank API v2 백그라운드 갱신 및 `npm run refresh-snapshot` 인증 키 (런타임은 `server/genrank.ts`에서만 읽음, 클라이언트 미노출) |
| `PUBLIC_ORIGIN` | 서버 전용 | 요청 헤더(`x-forwarded-proto` + `host`) 기반 | `canonical`, `og:url`, `og:image`, `robots.txt`, `sitemap.xml`에 사용할 절대 공개 오리진(예: `https://submeta.example.com`) |
| `CATALOG_REMOTE_URL` | 서버 전용 | GitHub raw 원장 URL | `server/catalogStore.ts` SWR 원격 카탈로그 URL 재정의 또는 비활성화 |
| `PORT` | 서버 전용 | `8080` | Express SSR 서버 수신 포트 (`K_SERVICE` 환경에서는 `0.0.0.0`, 로컬에서는 `127.0.0.1` 바인딩) |

---

## SSR 빌드 산출물 & 로컬 실행·검증

`npm run build`는 타입 검사 후 아래 3개 산출물을 생성합니다.

- `dist/client/` — Vite 클라이언트 정적 번들 및 SSR HTML 템플릿(`index.html`)
- `dist/server/entry-server.js` — Vite SSR 렌더러(`renderApp`)
- `dist-server/index.mjs` — esbuild로 번들된 Express SSR 서버 진입점

> 동적 OG PNG(`/og.png`, `/og/:kind/:slug.png`)는 번들된 SIL OFL 1.1 한글 폰트(`server/assets/og-font.otf`, Pretendard Bold)를 최우선으로 사용하므로 별도 시스템 폰트가 없는 최소 컨테이너에서도 한글이 깨지지 않습니다(누락 시 시스템 `NotoSansCJK` 폰트로 폴백).

```bash
# 의존성 설치 (npm 또는 bun)
npm install

# 프로덕션 빌드 (tsc --noEmit + dist/client + dist/server + dist-server/index.mjs)
npm run build

# 서버 실행 (기본 http://localhost:8080, 포트 지정 시 PORT=8099 npm start)
npm start

# 개발 모드 (클라이언트 HMR / 서버 watch)
npm run dev:client
npm run dev:server

# 전체 단위·통합 테스트
npm test

# 카탈로그 무결성·만료 임박 오프라인 감사
npm run check-catalog -- --offline-audit

# GenRank 정규화 스냅샷 갱신 (GENRANK_API_KEY 필요)
npm run refresh-snapshot
```

### 로컬 검증 체크리스트

```bash
# 1) 오프라인 감사 + 전체 테스트 + 프로덕션 빌드
npm run check-catalog -- --offline-audit && npm test && npm run build

# 2) 런타임 서버 시크릿 격리 확인 (런타임 코드는 server/genrank.ts만 참조)
rg -n "GENRANK_API_KEY" src server scripts tests

# 3) 빌드된 서버 실행 후 SSR·SEO·404·리다이렉트 확인 (별도 터미널 또는 포트 지정)
PORT=8099 npm start
```

### 4계층 최신화 파이프라인 (GitHub 네이티브 · 무배포 반영)

1. **Tier 1 (실시간 SWR + 일간 환율):**
   - `data/catalog.json`을 단일 원장(Single Source of Truth)으로 분리하고, `server/catalogStore.ts`가 `GET /api/catalog` 및 `POST /api/diagnose`에서 **SWR(6시간 TTL · Single-Flight Lock · 스키마 검증 · 로컬 폴백)** 방식으로 최신 원장을 불러옵니다. PR 머지 후 별도 재배포 없이 최신 가격·기준일이 자동 반영됩니다. (`CATALOG_REMOTE_URL` 환경 변수로 원격 URL 재정의/비활성화 가능)
   - `server/fx.ts` USD→KRW 일간 환율 캐시(실패 시 1,450원 폴백) + GenRank SWR 백그라운드 갱신.
2. **Tier 2 (주 2회 해시·가격토큰 비교 감시 & CI):**
   - `.github/workflows/catalog-watchdog.yml`이 매주 월·목 오전 9시 KST에 `scripts/check-catalog-freshness.mjs --update-baseline`을 실행해 `data/catalog-hashes.json` 대비 **본문 해시 및 가격 표기 토큰(`₩`, `원`, `$`) 변동**을 탐지하고, 변동 시 **자동 Pull Request**(권한 제한 시 GitHub Issue 자동 폴백)를 생성합니다.
   - `.github/workflows/ci.yml`이 `push`/`pull_request`마다 오프라인 원장 무결성 감사, 전체 테스트, 프로덕션 빌드를 검증합니다.
3. **Tier 3 (런타임 가드):** `src/engine/optimizer.ts`의 `expiresAt` 자동 만료 제외 및 D-7 임박 경고 배지.
4. **Tier 4 (사용자 제보):** 영수증 하단 `[가격 10초 제보 ↗]` 버튼으로 GitHub Issue 프리필 제보를 연결합니다.

---

## AI 코딩 도구 사용 범위 및 한계 공개

본 프로젝트는 **Antigravity AI 코딩 에이전트**를 활용해 기획 구현서 정리, TypeScript/React/Express 코드 및 테스트 작성, 문서화, 자동 검증을 수행했습니다.

- **알려진 한계:**
  - 통신사 제휴·연말 프로모션·카드사 혜택은 2026-12-28 공개 안내 기준이며, 실제 청구 금액은 개인 요금제·전월 실적·결합 시점에 따라 달라질 수 있습니다. (예: 공정위 요금유지 의무 종료 예정일 `2026-12-31` 이후 티빙·웨이브 요금 변동 가능)
  - `data/snapshot.json`에는 재배포 제한 준수를 위해 AI 답변 원문 전체를 저장하지 않고 집계 수치와 100자 이내 발췌만 보관합니다.
  - GenRank API의 `questions` 응답에는 `status: "retired"` 문항이 포함될 수 있어 전체 문항 수와 활성 문항 수에 차이가 있을 수 있으며, UI는 스냅샷 `totalQuestions` 값을 동적으로 표시합니다.
  - 2차 절감 카드(신규 발급 단종된 `KB 톡톡O` 제외)와 알뜰폰(MVNO) 요금제 안내는 참고용 가이드로 최적화 총액에 자동 차감하지 않습니다.
