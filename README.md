# 구독메타 (SubMeta)

**AI가 추천한 구독, 내 입맛대로 쪼개고 묶기**

GenRank.com API v2의 주간 AI 추천 데이터(`2026-12-27`, `methodology v7.3`)와 **2026년 12월 한국 7대 공식 절약 루트 원장**을 결합해, AI 추천 사각지대를 실측 감사하고 가장 싼 공식 결제 경로를 찾아 3단 절약 영수증으로 정리해 주는 무상태 웹 서비스입니다.

> *AI 추천 순위는 품질·판매 순위가 아닌 주요 AI의 추천 빈도 측정치이며, GenRank.com이 본 서비스를 보증하지 않습니다.*

---

## 핵심 기능

1. **AI 추천 사각지대 실측 감사**
   - `/questions/{slug}/results` 응답 텍스트에서 공식 결합 경유 언급률(25%), 가격 언급률(58%), iOS 인앱 수수료 경고율(10%)을 실측 집계합니다.
   - 멤버십 TOP 25 내 공식 허브(`유독`·`T우주`·`KT구독`) 진입 건수(**0건**)와 비공식 계정공유 도메인(`pickle.plus` 등) 인용 여부를 즉시 표시합니다.
2. **공식 최저가 결제 경로 탐색 (Exact Set-Cover DP)**
   - 5개 카테고리 21개 브랜드와 63개 공식 오퍼(유독 · T우주 · KT구독 · SSG 쓱7클럽 · 네이버 멤버십 슬롯/무광고 업그레이드/스포티파이 추가구독 · 배민클럽 · 쿠팡플레이 AVOD 0원 · 공식 3PACK/더블 · 연간권 · 대학생 할인)를 실시간 최적화합니다.
   - 네이버 디지털 슬롯 배타 제약(`exclusiveGroup`)과 스포티파이 추가구독(+5,900원) 종속 조건(`requiresMembershipOrOffer`), 만료 가드(`expiresAt`), 실시간 USD→KRW 환율(부가세 10% 포함)을 정확히 반영합니다.
3. **‘하나만 바꿔도 더 싼’ 1클릭 대안 스왑**
   - GenRank `/graph` 동반언급 엣지(UUID `node.id` 해석)와 `/matrix` 6개 AI 모델 지지 수(`N/6`)를 결합해 상위 동급 대안을 추천합니다.
4. **5축 구독 유연성 등급 (S~D) & 실제 질문 도감**
   - 구조 축 60점(경유 개방성·티어 유연성·공식 공유/웹 결제) + GenRank 실시간 축 40점(모델 합의·순위안정성·AI 1위 대비 실효 절감 갭)으로 역전 추천을 탐지합니다.
5. **실시간 3단 영수증 & 공유/알림**
   - URL 쿼리 공유, 브라우저 조합 저장(`localStorage`), 체크박스형 해지→가입 체크리스트, 2차 절감 팁(iOS 웹 전환 · 알뜰폰 요금제 · 2026 현역 AI/구독 카드), SVG/PNG(1080×1440) 영수증 저장, `.ics` 결제 점검 캘린더(CRLF/말일 클램핑), GitHub Issue 10초 가격 제보를 지원합니다.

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

- **SWR 캐싱 & 보안:** 컨테이너 콜드스타트 시 `data/snapshot.json`을 즉시 반환하고, 백그라운드 Single-Flight Lock으로 6시간 TTL(일요일 KST 억제, 2.1초 간격, 8초 타임아웃) 갱신을 수행합니다. `GENRANK_API_KEY`는 오직 `server/genrank.ts`에서만 읽으며 클라이언트 번들·응답·로그·Git에 노출하지 않습니다.

---

## 로컬 실행 & 검증

```bash
# 의존성 설치 (npm 또는 bun)
npm install

# 프로덕션 빌드 (타입검사 + 클라이언트 + 서버 번들)
npm run build

# 서버 실행 (http://localhost:8080)
npm start

# 전체 단위·통합 테스트
npm test

# 카탈로그 무결성·만료 임박 오프라인 감사
npm run check-catalog -- --offline-audit

# GenRank 정규화 스냅샷 갱신 (GENRANK_API_KEY 필요)
npm run refresh-snapshot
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
