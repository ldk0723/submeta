# 감자 깎기 (GAMJA PEEL)

월말 카드 명세서나 AI 추천 구독 조합을 원목 도마에 올려 **3겹 껍질(결합 누락 · AI 1위 인기세 · 인앱 통행세)**을 직접 깎아내고, GenRank 주간 데이터로 알감자 요금과 3개월 구독 로테이션까지 짜주는 한국 공식 구독 절약 도구입니다.

- 배포 주소: https://submeta-kr.cloud.run
- 시연 영상: https://www.youtube.com/watch?v=u-3eGNY3moU
- 데이터 기준: GenRank.com API v2 (`2026-12-27`, `v7.3`) × 한국 공식 절약 원장 (`2026-12-28`, 5분야 · 21브랜드 · 63오퍼)

| 데스크톱 (`1440×900`) | 모바일 (`375×812`) |
| :---: | :---: |
| ![감자 깎기 데스크톱 첫 화면](docs/screenshots/desktop-home.png) | ![감자 깎기 모바일 첫 화면](docs/screenshots/mobile-home.png) |

## 실행 및 검증 방법

```bash
# 1. 의존성 설치 (bun 권장 / npm 가능)
bun install --frozen-lockfile   # 또는 npm install

# 2. 타입 검사 + 클라이언트/SSR/서버 프로덕션 빌드
npm run build

# 3. SSR 서버 실행 (기본 http://localhost:8080)
npm start

# 4. 오프라인 원장 감사 + 전체 테스트 (14파일 · 102테스트)
npm run check-catalog -- --offline-audit && npm test

# 5. GenRank 스냅샷 갱신 (서버 환경변수 GENRANK_API_KEY 필요)
npm run refresh-snapshot
```

개발 모드: `npm run dev:client` (클라이언트 HMR), `npm run dev:server` (서버 watch).

## 핵심 경험 3가지

1. **도마 위 인터랙티브 감자 깎기** (`PotatoPeelBoard.tsx`, `statementParser.ts`, `redPenDiagnosis.ts`): 카드 결제 문자(한글/영문/USD, `Apple.com/bill` 자동 감지)를 붙여넣어 통감자로 올린 뒤, 드래그·탭·키보드로 3겹 껍질을 깎아 알감자 최적가와 PNG/SVG 영수증을 만듭니다. 미인식 입력·검색 결과 0건·빈 응답 상태(`empty`) 복구 안내도 포함합니다.
2. **GenRank 6모델 감자 저울 & 60건 응답 감사** (`AiPotatoScale.tsx`, `aiTax.ts`): 한국 AI 6모델 응답 `60건` 중 `75%(45건)`가 공식 결합을 누락하고 `90%(54건)`가 인앱 통행세를 경고하지 않으며, 멤버십 상위 25위 내 공식 허브 `0건` vs 비공식(`pickle.plus`) 인용 `3건`임을 원문 링크와 함께 공개합니다. 각 모델의 1위 추천 조합을 버튼 한 번으로 도마에 올려 무게를 비교합니다.
3. **이번 주 싹 난 감자 경보 & 3개월 로테이션** (`WeeklySproutAlert.tsx`, `RotationTimelinePanel.tsx`, `ics.ts`): 전주 대비 순위 변동(`Spotify ↑1`, `Claude ↑1`, `쿠팡 와우 ↓2` 등), 내 바구니 영향 배지, 만료 임박 혜택, 매주 월요일 점검 `.ics`(`RRULE:FREQ=WEEKLY;BYDAY=MO`), 3개월 교체표 `.ics`를 제공합니다.

## 개별 주소(SEO · 69 URL) & 고유 OG PNG

모든 페이지에 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, JSON-LD, 고유 `og:image`(1200×630 PNG)를 SSR HTML에 담아 제공합니다.

| 경로 | 용도 | 고유 OG 이미지 |
| --- | --- | --- |
| `/` | 감자 깎기 메인 도마 · 6모델 저울 · 주간 경보 | `/og.png` |
| `/categories` | 구독 분야 5개 감사 색인 | `/og/categories.png` |
| `/categories/software-ai-assistants` | 분야별 AI 추천 순위·매트릭스·인용 감사 | `/og/category/software-ai-assistants.png` |
| `/brands` | 한국 구독 브랜드 21종 비교 색인 | `/og/brands.png` |
| `/brands/chatgpt` | 브랜드별 4통신사 최저가·iOS 차액·AI 지지 | `/og/brand/chatgpt.png` |
| `/questions` | GenRank 질문 36개 응답 감사 목록 | `/og/questions.png` |
| `/questions/ai-assistants-best-general` | 질문별 공식 경유·인앱 경고 감사 결과 | `/og/question/ai-assistants-best-general.png` |
| `/tools/budget`, `/tools/benefits`, `/tools/split` | 예산 설계·숨은 혜택·공식 공동 정산 도구 | `/og/tool/{budget,benefits,split}.png` |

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
- AI 추천 순위는 추천 빈도 측정치이며 GenRank.com이 보증하지 않습니다.
