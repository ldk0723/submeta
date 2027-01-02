export type Carrier = 'MVNO' | 'SKT' | 'KT' | 'LGU';

export type UiCategory = 'ott' | 'music' | 'reading' | 'ai' | 'membership';

export type GenRankCategoryKey =
  | 'software-entertainment-videostreaming'
  | 'software-entertainment-musicstreaming'
  | 'content-online'
  | 'software-ai-assistants'
  | 'services-subscription';

export interface StructuralFlex {
  /** 할인·결합 경유 개방성 (0..25) */
  routeOpenness: number;
  /** 광고형/라이트/1인형 티어 세분화 및 해지 유연성 (0..20) */
  tierAndFlexibility: number;
  /** 공식 가족/추가회원 및 웹 결제 회피 용이성 (0..15) */
  legalSharingAndWeb: number;
}

/** high: 월 12~16만원대(사용량 약 5배), top: 월 30만원 안팎 */
/** 'past'는 요금이 오르기 전에 가입한 사람이 계속 내는 예전 가격 */
export type AiPlanLevel = 'high' | 'top' | 'past';

export interface HigherPlanDef {
  level: AiPlanLevel;
  label: string;
  directPriceKrw: number;
  usdPrice?: number;
  /** 결제 문자에서 이 요금제를 알아보는 말 */
  keywords: string[];
  checkedAt: string;
  /** 따로 더 내는 추가 상품. 이 구독이 묶인 상품의 나머지 구독은 그대로 둔다. */
  addOn?: boolean;
}

export interface BrandDef {
  id: string;
  name: string;
  uiCategory: UiCategory;
  genrankCategoryKey: GenRankCategoryKey;
  genrankSlug: string;
  directPriceKrw: number;
  usdPrice?: number;
  iosPriceKrw?: number;
  tierLabel: string;
  structuralFlex: StructuralFlex;
  officialUrl: string;
  cancelUrl?: string;
  higherPlans?: HigherPlanDef[];
  /** 정가 기준(tierLabel)보다 낮은 공식 요금제와 그 공식 웹 가격 */
  lowerTier?: { label: string; priceKrw: number };
}

export interface OfferDef {
  id: string;
  name: string;
  hubName: string;
  covers: string[];
  priceKrw: number;
  priceType: 'fixed' | 'fx_dynamic' | 'addon';
  usdPrice?: number;
  regularRefKrw?: number;
  exclusiveGroup?: string;
  /**
   * 종속 추가구독(예: 네이버 스포티파이 +5,900원).
   * 동일 조합 내 선행 오퍼 ID 또는 ownedMemberships ID 중 하나가 활성화돼야 선택 가능하다.
   */
  requiresMembershipOrOffer?: string[];
  /** 보유 멤버십 체크 시 해당 오퍼에서 차감되는 기본료 크레딧 */
  ownedDiscountByMembership?: Record<string, number>;
  /** 통신사 전용 오퍼 제한. 미지정 시 알뜰폰 포함 전 통신사 개방. */
  carriers?: Carrier[];
  hasAds: boolean;
  /** 이 상품에 들어 있는 구독 중, 정가 기준보다 낮은 요금제로 제공되는 구독 */
  lowerTierBrandIds?: string[];
  requiresContract: boolean;
  requiresAnnual: boolean;
  requiresStudent: boolean;
  /** 네이버 스무살클럽(세는나이 20~24세) 1년 무료 대상만 쓸 수 있는 경로 */
  requiresNaverClub?: boolean;
  /** LG U+ VIP콕 등 추가 정액 할인 */
  vipDiscountKrw?: number;
  /** 프로모션/요금유지 종료일 (YYYY-MM-DD) */
  expiresAt?: string;
  sourceUrl: string;
  checkedAt: string;
  note?: string;
  steps: string[];
  /** 사용자가 명세서에 입력한 현재 결제를 그대로 두는 선택지 */
  isCurrentPayment?: boolean;
}

export type AiPlans = Record<string, AiPlanLevel>;

export interface UserConstraints {
  carrier: Carrier;
  allowAds: boolean;
  allowContract: boolean;
  allowAnnual: boolean;
  isStudent: boolean;
  naverClub?: boolean;
  ownedMemberships: string[];
  referenceDate?: string;
  fxRate?: number;
  uplusVip?: boolean;
  /** 기본이 아닌 AI 요금제를 쓰는 구독. 없으면 월 3만원 안팎의 기본 요금제다. */
  aiPlans?: AiPlans;
  /** 명세서에서 읽은 구독별 실제 월 결제액. 정가보다 싸면 '그대로 유지'도 후보가 된다. */
  currentPaymentsKrw?: Record<string, number>;
}

export interface PresetDef {
  id: string;
  label: string;
  description: string;
  /** 통계를 못 받았을 때만 쓰는 저장값 */
  brandIds: string[];
  /** 어느 GenRank 질문에서 몇 개를 고를지 */
  picks: Array<{ question: string; take: number; studentPriceOnly?: boolean }>;
  constraints: Partial<UserConstraints>;
  note?: string;
}

export interface AdvisoryCardDef {
  id: string;
  name: string;
  issuer: string;
  category: 'ai' | 'ott' | 'both';
  benefitSummary: string;
  monthlyCapKrw: number;
  minSpendKrw: number;
  note: string;
  sourceUrl: string;
  checkedAt: string;
}

export interface ResolvedOffer {
  offer: OfferDef;
  effectivePriceKrw: number;
  coveredBrands: string[];
  appliedVipDiscount: boolean;
  appliedOwnedDiscountKrw: number;
  daysUntilExpiry: number | null;
}

export interface YoutubeLiteTip {
  suggestedPriceKrw: number;
  monthlySavingsKrw: number;
  via: string;
  reason: string;
}

export interface IosWarning {
  brandId: string;
  brandName: string;
  webPriceKrw: number;
  iosPriceKrw: number;
  extraFeeKrw: number;
}

export interface MvnoTip {
  brandId: string;
  title: string;
  summary: string;
  sourceUrl: string;
}

export interface OptimizeResult {
  selectedBrandIds: string[];
  chosenOffers: ResolvedOffer[];
  aiRank1TotalKrw: number;
  directTotalKrw: number;
  optimalTotalKrw: number;
  savingsVsDirectKrw: number;
  savingsVsAiRank1Krw: number;
  annualSavingsKrw: number;
  savingsRatePct: number;
  steps: Array<{
    order: number;
    kind: 'cancel' | 'subscribe' | 'check';
    label: string;
    url?: string;
  }>;
  youtubeLiteTip: YoutubeLiteTip | null;
  expiringSoonOffers: Array<{
    offerId: string;
    name: string;
    expiresAt: string;
    daysLeft: number;
  }>;
  iosWarnings: IosWarning[];
  mvnoTips: MvnoTip[];
  advisoryCards: AdvisoryCardDef[];
}

export interface SnapshotRanking {
  id: string;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previous_rank: number | null;
}

export interface SnapshotQuestionMentions {
  fromWeek: string;
  toWeek: string;
  trials: number;
  brands: Array<{ slug: string; mentions: number; meanRank: number }>;
}

export type RouteKey =
  | 'naver'
  | 'udok'
  | 'tups'
  | 'kt'
  | 'ssg'
  | 'baemin'
  | 'bundle'
  | 'annual'
  | 'student';

/** GenRank 구독 slug별로, 그 구독이 나온 답변 수와 할인 경로를 말한 답변 수 */
export type SnapshotQuestionRouteMentions = Record<
  string,
  { answers: number; routes: Partial<Record<RouteKey, number>> }
>;

export interface SnapshotQuestion {
  id: string;
  slug: string;
  text: string;
  intent: string | null;
  status: string;
  score: number;
  weeks_measured: number;
  audit?: AuditSummary;
  /** 추천 조합에 쓰는 질문에만 있는 최근 4주 언급 집계 */
  mentions4w?: SnapshotQuestionMentions;
  /** 답변 원문을 받은 질문에만 있는 할인 경로 언급 수(감자 깎기가 직접 센 값) */
  routeMentions?: SnapshotQuestionRouteMentions;
}

export interface SnapshotGraphNode {
  id: string;
  slug: string;
  name: string;
  rank: number;
  answers: number;
}

export interface SnapshotGraphEdge {
  a: string;
  b: string;
  answers: number;
  questions: number;
  surfaces: number;
}

export interface SnapshotMatrixCell {
  model_id: string;
  trials: number;
  mentions: number;
}

export interface SnapshotMatrixRow {
  id: string;
  slug: string;
  name: string;
  rank: number;
  cells: SnapshotMatrixCell[];
  total: { trials: number; mentions: number };
}

export interface SnapshotCitationDomain {
  domain: string;
  type: string;
  responses: number;
  questions: number;
  models: number;
  urls: Array<{ url: string; title: string | null; responses: number }>;
}

export interface AuditSummary {
  totalResponses: number;
  officialRouteMentions: number;
  officialRouteRatePct: number;
  priceMentions: number;
  priceMentionRatePct: number;
  inAppWarningMentions: number;
  inAppWarningRatePct: number;
  unofficialDomainHits: number;
  sampleExcerpt?: string;
}

export interface SnapshotCategoryData {
  key: GenRankCategoryKey;
  nameKo: string;
  rankings: SnapshotRanking[];
  questionsTotal: number;
  questions: SnapshotQuestion[];
  graph: {
    nodes: SnapshotGraphNode[];
    edges: SnapshotGraphEdge[];
  };
  matrix: {
    surfaces: string[];
    rows: SnapshotMatrixRow[];
  };
  citations: {
    answers: number;
    domains: SnapshotCitationDomain[];
  };
}

export interface SnapshotData {
  weekStart: string;
  methodologyVersion: string;
  generatedAt: string;
  catalogCheckedAt: string;
  totalQuestions: number;
  categories: Record<GenRankCategoryKey, SnapshotCategoryData>;
  globalAudit: {
    totalAuditedResponses: number;
    officialRouteMentions: number;
    officialRouteRatePct: number;
    priceMentions: number;
    priceMentionRatePct: number;
    inAppWarningMentions: number;
    inAppWarningRatePct: number;
    unofficialCitationCount: number;
    unofficialDomains: string[];
    hubInMembershipTop25: number;
  };
}

export interface SwapSuggestion {
  fromBrandId: string;
  fromBrandName: string;
  fromRank: number | null;
  fromModelSupport: number;
  toBrandId: string;
  toBrandName: string;
  toRank: number | null;
  toModelSupport: number;
  modelCount: number;
  coMentionAnswers: number;
  categoryKey: GenRankCategoryKey;
  beforeTotalKrw: number;
  afterTotalKrw: number;
  extraSavingsKrw: number;
  unlockedOfferName: string;
  nextBrandIds: string[];
  nextAiPlans?: AiPlans;
}

export type FlexibilityGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface FlexibilityScore {
  brandId: string;
  brandName: string;
  uiCategory: UiCategory;
  genrankCategoryKey: GenRankCategoryKey;
  genrankSlug: string;
  rank: number | null;
  previousRank: number | null;
  supportedModels: number;
  totalModels: number;
  routeOpenness: number;
  tierAndFlexibility: number;
  legalSharingAndWeb: number;
  aiConsensusStability: number;
  aiVsValueGap: number;
  totalScore: number;
  grade: FlexibilityGrade;
  bestPriceKrw: number;
  directPriceKrw: number;
  isInversionHighlight: boolean;
}

export interface ShareState {
  brandIds: string[];
  carrier: Carrier;
  allowAds: boolean;
  allowContract: boolean;
  allowAnnual: boolean;
  isStudent: boolean;
  naverClub?: boolean;
  ownedMemberships: string[];
  uplusVip: boolean;
  swapApplied?: boolean;
  modelId?: string;
  iosBrandIds?: string[];
  aiPlans?: AiPlans;
}

export interface ReceiptPayload {
  title?: string;
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt: string;
  fxRate: number;
  carrierLabel: string;
  selectedBrandNames: string[];
  offers: Array<{ name: string; hubName: string; priceKrw: number }>;
  aiRank1TotalKrw: number;
  directTotalKrw: number;
  optimalTotalKrw: number;
  savingsVsDirectKrw: number;
  annualSavingsKrw: number;
  disclaimer?: string;
  /** AI 답변이 빠뜨린 할인을 적은 한 문장 */
  missedSummary?: string;
  /** 절약액을 나눈 줄. 합이 savingsVsDirectKrw와 같다. */
  savingsRows?: Array<{ label: string; cutKrw: number }>;
  originalPaidTotalKrw?: number;
}

export interface MvnoGuideEntry {
  title: string;
  summary: string;
  sourceUrl: string;
}

export interface CatalogLedger {
  schemaVersion: 1;
  catalogCheckedAt: string;
  brands: BrandDef[];
  offers: OfferDef[];
  presets: PresetDef[];
  advisoryCards: AdvisoryCardDef[];
  mvnoGuides: Record<string, MvnoGuideEntry>;
}

