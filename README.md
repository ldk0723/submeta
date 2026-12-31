# 빨간 펜 (Red Pen)

월말 카드 명세서나 구독 목록을 넣으면 3초 만에 빨간펜으로 영수증을 깎아주고, GenRank 주간 데이터로 다음 달 갈아탈 3개월 구독 로테이션까지 짜주는 한국 공식 구독 절약 도구입니다.

- 배포 주소: https://submeta-kr.cloud.run
- 시연 영상: https://www.youtube.com/watch?v=u-3eGNY3moU
- 데이터 기준: GenRank.com API v2 (`2026-12-27`, `v7.3`) × 한국 공식 절약 원장 (`2026-12-28`, 5분야 · 21브랜드 · 63오퍼)

| 데스크톱 (`1440×900`) | 모바일 (`375×812`) |
| :---: | :---: |
| ![빨간 펜 데스크톱 첫 화면](docs/screenshots/desktop-home.png) | ![빨간 펜 모바일 첫 화면](docs/screenshots/mobile-home.png) |

## 실행 및 검증 방법

```bash
# 1. 의존성 설치 (bun 권장 / npm 가능)
bun install --frozen-lockfile   # 또는 npm install

# 2. 타입 검사 + 클라이언트/SSR/서버 프로덕션 빌드
npm run build

# 3. SSR 서버 실행 (기본 http://localhost:8080)
npm start

# 4. 오프라인 원장 감사 + 전체 테스트 (14파일 · 99테스트)
npm run check-catalog -- --offline-audit && npm test

# 5. GenRank 스냅샷 갱신 (서버 환경변수 GENRANK_API_KEY 필요)
npm run refresh-snapshot
```

개발 모드: `npm run dev:client` (클라이언트 HMR), `npm run dev:server` (서버 watch).

## 핵심 기능 3가지

1. **명세서 빨간펜 교정** (`statementParser.ts`, `redPenDiagnosis.ts`): 카드 결제 문자(한글/영문/USD, `Apple.com/bill` 자동 감지)를 로컬 파싱해 `결합 누락세 · AI 인기세 · 앱스토어 통행세`로 분해하고 진단명 도장 PNG/SVG 영수증을 만듭니다.
2. **3개월 로테이션 & `.ics`** (`rotation.ts`, `ics.ts`): GenRank `/graph`, 주간 순위 변동, 네이버 슬롯 배타 제약, 만료 임박(`D-14`)을 결합해 3개월 교체표와 `VEVENT` 3건 `.ics`를 생성합니다.
3. **교차 데이터 3대 발견** (`aiTax.ts`, `CrossDataDiscoveries.tsx`): 세트 결합 절벽(`TVING+넷플릭스 -67.4%` 등 반값 이상), 순위 vs 실체감가 역전(`1.7~4.1배`), 공식 허브 `0건` vs `pickle.plus` 인용 `3건`을 원문 링크와 함께 공개합니다.

## GenRank.com API v2 호출 경로 (1회 갱신 = 36콜)

| 엔드포인트 | 호출 | 용도 |
| --- | ---: | --- |
| `GET /runs?language=ko&limit=5` | 1 | 최신 완료 회차(`week_start`) 확인 |
| `GET /categories/{key}/rankings?language=ko&limit=30` | 5 | 21브랜드 순위·전주 변동·허브 진입 |
| `GET /categories/{key}/questions?language=ko` | 5 | 분야별 측정 질문·slug 목록(36문항) |
| `GET /categories/{key}/graph?language=ko&nodes=20&domains=5` | 5 | 동반언급 스왑·세트 결합 절벽 |
| `GET /categories/{key}/matrix?language=ko&limit=15` | 5 | 모델 지지 수(`N/6`)·유연성 채점 |
| `GET /categories/{key}/citations?language=ko&limit=8&urls=2` | 5 | 비공식 계정공유 도메인 인용 검출 |
| `GET /questions/{slug}/results?language=ko` | 10 | 문항별 공식 경로 언급 집계(원문 미저장) |

- **캐싱·보안:** 콜드스타트 시 `data/snapshot.json` 즉시 응답 + 6시간 TTL SWR 갱신. `GENRANK_API_KEY`는 런타임 중 **`server/genrank.ts`에서만** 읽습니다.

## 핵심 근거 파일 지도

- **SSR · SEO(69 URL) · OG PNG:** `server/seo.ts`, `src/router.ts`, `server/og.ts`, `server/index.ts`
- **API 지연(800ms)·오류·폴백·재시도:** `src/hooks/useEditionData.ts`, `src/components/DataStatusBanner.tsx`
- **엔진:** `src/engine/statementParser.ts`, `src/engine/redPenDiagnosis.ts`, `src/engine/rotation.ts`
- **모바일(`375×812`) 반응형:** `src/styles/theme.css`, `src/pages/HomePage.tsx`
- **환경 변수:** `GENRANK_API_KEY`(서버), `PUBLIC_ORIGIN`, `CATALOG_REMOTE_URL`, `PORT`(기본 `8080`)
- AI 추천 순위는 추천 빈도 측정치이며 GenRank.com이 보증하지 않습니다. Antigravity AI 코딩 에이전트로 구현·검증했습니다.
