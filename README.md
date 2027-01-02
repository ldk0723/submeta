# 감자 깎기 (GAMJA PEEL)

쓰는 구독을 감자밭에서 뽑으면 한국 공식 할인 경로로 껍질을 깎아 월 요금을 줄여 주는 웹앱입니다. AI가 추천만 하고 알려주지 않은 공식 할인을 GenRank 답변 원문에서 찾아 함께 보여줍니다.

- 배포 주소: https://gamja-peel.cloud.run
- 시연 영상: https://www.youtube.com/watch?v=u-3eGNY3moU
- 데이터 기준: GenRank.com API v2 (`2026-12-27`, `v7.3`) × 한국 공식 절약 원장 (`2026-12-28`, 5분야 · 23브랜드 · 70오퍼)

## 실행 및 검증 방법

```bash
# 1. 의존성 설치 (bun 권장 / npm 가능)
bun install --frozen-lockfile   # 또는 npm install

# 2. 타입 검사 + 클라이언트/SSR/서버 프로덕션 빌드
npm run build

# 3. SSR 서버 실행 (기본 http://localhost:8080)
npm start

# 4. 오프라인 원장 감사 + 전체 테스트 (25파일 · 161테스트)
npm run check-catalog -- --offline-audit && npm test

# 5. GenRank 스냅샷 갱신 (서버 환경변수 GENRANK_API_KEY 필요)
npm run refresh-snapshot
```

개발 모드: `npm run dev:client` (클라이언트 HMR), `npm run dev:server` (서버 watch).

## 핵심 경험 3가지

1. **감자밭과 감자 깎기** (`SubscriptionPicker.tsx`, `PotatoPeelBoard.tsx`, `statementParser.ts`): 구독을 뽑거나 카드 결제 문자를 붙여 넣고 드래그·탭·키보드로 껍질을 깎습니다. 결제 문자에 금액이 있으면 정가가 아니라 실제로 내는 금액에서 계산하고, 지금 내는 금액이 더 싸면 바꾸라고 하지 않습니다. 싹의 모양은 GenRank 주간 순위 변동입니다.
2. **AI가 빠뜨린 공식 할인** (`AiMissedFacts.tsx`, `audit.ts`): AI 답변 60개 중 41개가 네이버 멤버십, 유독, T우주 같은 공식 결합 상품을 말하지 않았습니다. 멤버십을 직접 물은 질문 2개를 빼면 48개 중 7개만 말했습니다. 질문마다 GenRank 원문으로 연결합니다.
3. **알감자 영수증** (`ReceiptSidebar.tsx`, `receipt.ts`): 구독별 할인 이유와 광고형·약정·연간 결제 조건, 갈아타기 순서를 보여주고 PNG·SVG·공유 문구·`.ics` 알림으로 내보냅니다. 3개월 교체표는 아래 상세 근거에서 볼 수 있습니다.

### 기본 조합과 특성별 추천 조합

`기본`, `AI로 일하는 직장인`, `대학생`, `드라마·예능`, `스포츠 중계`, `아이 있는 집`, `배달 자주 시키는 집`, `책·음악`마다 어울리는 GenRank 질문을 정해 두고(`data/catalog.json`의 `presets`), 그 질문의 최근 4주 답변에 가장 많이 나온 구독을 담습니다(`presets.ts`). 매주 데이터가 바뀌면 조합도 바뀌며, 구독마다 질문 링크와 언급 횟수를 보여줍니다. 질문 선택은 감자 깎기가 했고, 언급 횟수는 AI 추천 빈도이지 실제 이용자 수가 아닙니다. 앱 이름과 결제하는 구독이 다르면 바꿔 담습니다(YouTube Music → YouTube Premium, 쿠팡플레이·쿠팡이츠 → 쿠팡 와우, 배달의민족 → 배민클럽, 요기요 → 요기패스X).

### 네이버 멤버십 1년 무료(스무살클럽)

네이버는 세는나이 20~24세(2027년에는 2004~2008년생)에게 멤버십을 1년 무료로 줍니다. 모두가 대상은 아니므로 기본값은 꺼짐이고, 감자밭이나 할인 조건에서 켜면 네이버 멤버십 0원 경로와 넷플릭스·Spotify 선택 혜택까지 다시 계산합니다. `대학생` 조합은 켠 상태로 시작합니다. 계정당 한 번이며 1년 뒤 월 4,900원이 더 나간다는 점을 화면에 적었습니다. 발급 기한은 2027-02-28로 잡아 그 뒤에는 계산에서 자동으로 빠집니다(기한은 공식 공지가 아닌 안내 글 기준).

### 답변을 확인한 질문을 고른 기준

5개 분야마다 측정 중인 질문 가운데 가격·구독을 묻는 질문(`가성비|구독|요금|유료|무료|멤버십`)을 먼저, GenRank 점수 순으로 2개씩 고릅니다. 모자라면 나머지를 점수 순으로 채웁니다. 상품 이름이 답변에 나오는지는 감자 깎기가 직접 셌으며 GenRank의 공식 지표가 아닙니다.

## 개별 주소(SEO · 71 URL) & 고유 OG PNG

모든 페이지에 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, JSON-LD, 고유 `og:image`(1200×630 PNG)를 SSR HTML에 담아 제공합니다.

| 경로 | 용도 | 고유 OG 이미지 |
| --- | --- | --- |
| `/` | 감자 깎기 · AI가 빠뜨린 할인 · 감자밭 · 영수증 | `/og.png` |
| `/categories` | 구독 분야 5개 감사 색인 | `/og/categories.png` |
| `/categories/software-ai-assistants` | 분야별 AI 추천 순위·매트릭스·인용 감사 | `/og/category/software-ai-assistants.png` |
| `/brands` | 한국 구독 브랜드 23종 비교 색인 | `/og/brands.png` |
| `/brands/chatgpt` | 브랜드별 4통신사 최저가·iOS 차액·AI 지지 | `/og/brand/chatgpt.png` |
| `/questions` | GenRank 질문 36개 응답 감사 목록 | `/og/questions.png` |
| `/questions/ai-assistants-best-general` | 질문별 공식 경유·인앱 경고 감사 결과 | `/og/question/ai-assistants-best-general.png` |
| `/tools/budget`, `/tools/benefits`, `/tools/split` | 예산 설계(월 20만원까지, AI Ultra·Pro·Max 요금제 선택)·숨은 혜택·공식 공동 정산 도구 | `/og/tool/{budget,benefits,split}.png` |

## GenRank.com API v2 호출 경로 (1회 갱신 = 42콜)

| 엔드포인트 | 호출 | 용도 |
| --- | ---: | --- |
| `GET /runs?language=ko&limit=5` | 1 | 최신 완료 회차(`week_start`) 확인 |
| `GET /categories/{key}/rankings?language=ko&limit=30` | 5 | 23브랜드 순위·전주 변동·허브 진입 |
| `GET /categories/{key}/questions?language=ko` | 5 | 분야별 측정 질문·slug 목록(36문항) |
| `GET /categories/{key}/graph?language=ko&nodes=20&domains=5` | 5 | 동반언급 스왑·세트 결합 절벽 |
| `GET /categories/{key}/matrix?language=ko&limit=15` | 5 | 모델 지지 수(`N/6`)·유연성 채점 |
| `GET /categories/{key}/citations?language=ko&limit=8&urls=2` | 5 | 비공식 계정공유 도메인 인용 검출 |
| `GET /questions/{slug}/results?language=ko` | 16 | 문항별 공식 경로 언급(10문항)과 추천 조합용 최근 4주 구독 언급 집계, 구독별 할인 경로 언급 수(원문 미저장) |

- **캐싱·보안:** 콜드스타트 시 `data/snapshot.json` 즉시 응답 + 6시간 TTL SWR 갱신. `GENRANK_API_KEY`는 런타임 중 **`server/genrank.ts`에서만** 읽습니다.
- AI 추천 순위는 추천 빈도 측정치이며 GenRank.com이 보증하지 않습니다.
