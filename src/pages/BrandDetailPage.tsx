import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { describeRankMove } from '../components/Sprout';
import {
  formatModelSurfaceLabel,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '../engine/aiTax';
import { CARRIER_LABELS, CATEGORY_META, isOfferOpen } from '../engine/catalog';
import {
  describeModelSupport,
  FLEXIBILITY_NOTE,
  getFlexibilityParts,
} from '../engine/flexibilityParts';
import { getBrandDirectPriceKrw, optimizeBundle, resolveOfferPrice } from '../engine/optimizer';
import { getLowerTierLabel } from '../engine/savingsSplit';
import type {
  Carrier,
  CatalogLedger,
  FlexibilityScore,
  OfferDef,
  OptimizeResult,
  SnapshotData,
  UserConstraints,
} from '../engine/types';
import { buildBrandPath, buildCategoryPath, buildQuestionPath } from '../router';

export interface BrandDetailPageProps {
  brandId: string;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  constraints: UserConstraints;
  fxRate: number;
  flexibilityScore: FlexibilityScore | undefined;
  onAddBrandAndGoHome: (brandId: string) => void;
  onNavigate?: (href: string) => void;
}

const CARRIERS: readonly Carrier[] = ['MVNO', 'SKT', 'KT', 'LGU'];

const won = (value: number) => `월 ${value.toLocaleString('ko-KR')}원`;

const offerNames = (result: OptimizeResult) =>
  result.chosenOffers.map((chosen) => chosen.offer.name).join(', ') || '공식 홈페이지';

/** 이 상품을 쓰려면 필요한 조건을 말로 적는다. */
function describeConditions(offer: OfferDef): string {
  return [
    offer.carriers && `${offer.carriers.map((c) => CARRIER_LABELS[c]).join(', ')} 고객`,
    offer.requiresContract && '12개월 약정',
    offer.requiresAnnual && '1년치 한 번에 결제',
    offer.requiresStudent && '대학생',
    offer.requiresNaverClub && '2004~2008년생',
  ]
    .filter(Boolean)
    .join(', ');
}

export function BrandDetailPage({
  brandId,
  snapshot,
  catalog,
  constraints,
  fxRate,
  flexibilityScore,
  onAddBrandAndGoHome,
  onNavigate,
}: BrandDetailPageProps) {
  const brand = catalog.brands.find((b) => b.id === brandId);
  if (!brand) {
    return (
      <div className="pt-6 text-base">
        <p>이 구독의 정보를 찾지 못했어요.</p>
        <a
          href="/brands"
          onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
          className="text-link tap-target inline-flex items-center"
        >
          구독 모두 보기
        </a>
      </div>
    );
  }

  const category = snapshot.categories[brand.genrankCategoryKey];
  const ranking = category?.rankings.find((r) => r.slug === brand.genrankSlug);
  const matrixRow = category?.matrix.rows.find((r) => r.slug === brand.genrankSlug);
  const directPriceKrw = getBrandDirectPriceKrw(brand.id, fxRate, catalog);
  const iosExtraKrw = Math.max(0, (brand.iosPriceKrw ?? 0) - directPriceKrw);

  const findCheapest = (carrier: Carrier, withLongTerm: boolean) =>
    optimizeBundle(
      [brand.id],
      {
        ...constraints,
        carrier,
        allowAds: true,
        allowContract: withLongTerm,
        allowAnnual: withLongTerm,
        uplusVip: withLongTerm && carrier === 'LGU',
      },
      catalog,
      snapshot,
    );
  const byCarrier = CARRIERS.map((carrier) => ({
    carrier,
    monthly: findCheapest(carrier, false),
    longTerm: findCheapest(carrier, true),
  }));
  const cheapestOf = (pick: (row: (typeof byCarrier)[number]) => OptimizeResult) =>
    byCarrier.map(pick).reduce((a, b) => (b.optimalTotalKrw < a.optimalTotalKrw ? b : a));
  const best = cheapestOf((row) => row.monthly);
  const bestLongTerm = cheapestOf((row) => row.longTerm);
  const bestKrw = best.optimalTotalKrw;
  const savedKrw = directPriceKrw - bestKrw;
  const isSameForAll = byCarrier.every(
    (row) =>
      row.monthly.optimalTotalKrw === bestKrw &&
      row.longTerm.optimalTotalKrw === bestLongTerm.optimalTotalKrw,
  );
  const lowerTier = best.chosenOffers
    .map(({ offer }) => getLowerTierLabel(offer, brand))
    .find(Boolean);

  const offers = catalog.offers
    .filter(
      (offer) =>
        offer.covers.includes(brand.id) && isOfferOpen(offer, constraints.referenceDate),
    )
    .map((offer) => ({
      offer,
      priceKrw: resolveOfferPrice(offer, { ...constraints, fxRate }).priceKrw,
    }))
    .sort((a, b) => a.priceKrw - b.priceKrw);

  const nodes = category?.graph.nodes ?? [];
  const brandNode = nodes.find((n) => n.slug === brand.genrankSlug);
  const coMentions = (category?.graph.edges ?? [])
    .filter((edge) => brandNode && (edge.a === brandNode.id || edge.b === brandNode.id))
    .sort((a, b) => b.answers - a.answers)
    .slice(0, 6)
    .flatMap((edge) => {
      const other = nodes.find((n) => n.id === (edge.a === brandNode!.id ? edge.b : edge.a));
      if (!other) return [];
      const otherBrand = catalog.brands.find(
        (b) =>
          b.genrankCategoryKey === brand.genrankCategoryKey && b.genrankSlug === other.slug,
      );
      return [{ other, otherBrand, answers: edge.answers }];
    });

  const mvnoGuide = catalog.mvnoGuides[brand.id];
  const questions = category?.questions.slice(0, 5) ?? [];

  return (
    <div className="space-y-10 sm:space-y-14">
      <div>
        <PageHeader
          crumbs={[{ label: '구독별 요금', href: '/brands' }]}
          here={brand.name}
          title={
            savedKrw > 0
              ? `${brand.name} 구독료, 월 ${bestKrw.toLocaleString('ko-KR')}원까지 깎여요`
              : `${brand.name} 구독료, 월 ${directPriceKrw.toLocaleString('ko-KR')}원이에요`
          }
          weekStart={snapshot.weekStart}
          methodologyVersion={snapshot.methodologyVersion}
          catalogCheckedAt={catalog.catalogCheckedAt}
          genrankHref={genrankEntityUrl(brand.genrankSlug)}
          onNavigate={onNavigate}
        >
          <p>
            {savedKrw > 0
              ? `한 달씩 결제하고 약정이 없을 때 가장 싼 공식 가격이에요.${lowerTier ? ` ${lowerTier} 요금제로 낮춘 값이에요.` : ' 요금제는 그대로예요.'}`
              : '한 달씩 결제할 때는 공식 홈페이지보다 싼 곳을 찾지 못했어요.'}
          </p>
        </PageHeader>

        <figure className="mt-7 flex items-end justify-center gap-5 rounded-[28px] bg-[#F1E2C3] px-4 pt-7 pb-5 text-center sm:gap-16 sm:px-8">
          {[
            { label: brand.tierLabel, krw: directPriceKrw, peeledPct: 0 },
            ...(savedKrw > 0
              ? [{ label: offerNames(best), krw: bestKrw, peeledPct: 100 }]
              : []),
          ].map((potato) => (
            <div key={potato.peeledPct} className="w-[46%] max-w-[300px]">
              <MiniPotato
                peeledPct={potato.peeledPct}
                face={potato.peeledPct > 0}
                className="mx-auto"
                style={{
                  width: `${Math.max(22, Math.sqrt(potato.krw / Math.max(1, directPriceKrw)) * 100)}%`,
                }}
              />
              <p className="font-jua mt-2 text-[22px] whitespace-nowrap tabular-nums sm:text-[30px]">
                {won(potato.krw)}
              </p>
              <p className="text-sm leading-snug break-keep sm:text-[15px]">{potato.label}</p>
            </div>
          ))}
          <figcaption className="sr-only">
            감자 크기는 금액에 비례해요. 왼쪽이 정가, 오른쪽이 가장 싼 공식 가격이에요.
          </figcaption>
        </figure>
        {iosExtraKrw > 0 && (
          <p className="mt-3 text-base break-keep">
            아이폰 앱에서 결제하면 {won(iosExtraKrw)}을 더 내요. 공식 홈페이지에서 결제하세요.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-base">
          <button type="button" onClick={() => onAddBrandAndGoHome(brand.id)} className="btn">
            내 구독에 담고 계산하기
          </button>
          <a href={brand.officialUrl} target="_blank" rel="noreferrer" className="text-link">
            공식 사이트
          </a>
          {brand.cancelUrl && (
            <a href={brand.cancelUrl} target="_blank" rel="noreferrer" className="text-link">
              해지 방법
            </a>
          )}
        </div>
      </div>

      <section className="section-rule text-base">
        <h2 className="font-serif-kr text-2xl">통신사마다 다를까요?</h2>
        {isSameForAll ? (
          <p className="mt-3 max-w-[46em] leading-relaxed break-keep">
            {CARRIERS.map((carrier) => CARRIER_LABELS[carrier]).join(', ')} 모두{' '}
            <b>{won(bestKrw)}</b>으로 같아요 ({offerNames(best)}).
            {bestLongTerm.optimalTotalKrw < bestKrw &&
              ` 약정을 걸거나 1년치를 한 번에 내면 ${won(bestLongTerm.optimalTotalKrw)}까지 내려가요 (${offerNames(bestLongTerm)}).`}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {byCarrier.map((row) => (
              <li key={row.carrier} className="flex flex-wrap items-baseline gap-x-6 py-3">
                <b className="w-16 shrink-0 font-semibold">{CARRIER_LABELS[row.carrier]}</b>
                <span className="font-jua w-32 shrink-0 text-xl tabular-nums">
                  {won(row.monthly.optimalTotalKrw)}
                </span>
                <span className="min-w-0 flex-1 basis-[16rem] break-keep">
                  {offerNames(row.monthly)}
                  {row.longTerm.optimalTotalKrw < row.monthly.optimalTotalKrw && (
                    <span className="block text-[15px] text-[#6B4B2E]">
                      약정, 1년치 결제, VIP 할인까지 쓰면 {won(row.longTerm.optimalTotalKrw)} (
                      {offerNames(row.longTerm)})
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section-rule text-base">
        <h2 className="font-serif-kr text-2xl">결제할 수 있는 공식 상품 {offers.length}개</h2>
        <ul className="mt-2 divide-y divide-[#E6D6B8]">
          {offers.map(({ offer, priceKrw }) => {
            const tier = getLowerTierLabel(offer, brand);
            const conditions = describeConditions(offer);
            const together = offer.covers.filter((id) => id !== brand.id);
            return (
              <li
                key={offer.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4"
              >
                <div className="min-w-0 flex-1 basis-[18rem] break-keep">
                  <p className="font-semibold">
                    {offer.name}
                    {(tier || offer.hasAds) && (
                      <span className="ml-2 rounded-md bg-[#F1E2C3] px-2 py-0.5 text-sm font-medium whitespace-nowrap">
                        {tier ?? '광고 있음'}
                      </span>
                    )}
                  </p>
                  {conditions && <p className="text-[15px] text-[#A9311D]">{conditions}만 가능</p>}
                  {together.length > 0 && (
                    <p className="text-[15px]">
                      같이 들어 있는 구독:{' '}
                      {together.map((id, index) => {
                        const other = catalog.brands.find((b) => b.id === id);
                        return (
                          <span key={id}>
                            {index > 0 && ', '}
                            {other ? (
                              <a
                                href={buildBrandPath(id)}
                                onClick={(e) => handleNavClick(e, buildBrandPath(id), onNavigate)}
                                className="text-link"
                              >
                                {other.name}
                              </a>
                            ) : (
                              id
                            )}
                          </span>
                        );
                      })}
                    </p>
                  )}
                  {offer.note && <p className="text-[15px] text-[#6B4B2E]">{offer.note}</p>}
                </div>
                <p className="shrink-0 sm:text-right">
                  <span className="font-jua text-xl tabular-nums">{won(priceKrw)}</span>{' '}
                  <span className="text-sm text-[#6B4B2E] tabular-nums sm:block">
                    {offer.checkedAt} 확인{' '}
                    <a
                      href={offer.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${offer.name} 공식 안내`}
                      className="text-link ml-1"
                    >
                      공식 안내
                    </a>
                  </span>
                </p>
              </li>
            );
          })}
        </ul>
        {mvnoGuide && (
          <p className="mt-4 max-w-[46em] leading-relaxed break-keep">
            <b className="font-semibold">{mvnoGuide.title}</b> {mvnoGuide.summary}{' '}
            <a href={mvnoGuide.sourceUrl} target="_blank" rel="noreferrer" className="text-link">
              알뜰폰 요금제 안내
            </a>
          </p>
        )}
      </section>

      <section className="section-rule grid gap-x-14 gap-y-10 text-base lg:grid-cols-2">
        <div>
          <h2 className="font-serif-kr text-2xl">AI는 얼마나 추천할까요?</h2>
          <p className="mt-2 break-keep">
            {CATEGORY_META[brand.uiCategory].label} 분야{' '}
            {describeRankMove(ranking?.rank, ranking?.previous_rank)}
            {flexibilityScore &&
              `, ${describeModelSupport(flexibilityScore.supportedModels, flexibilityScore.totalModels)}했어요`}
            . 아래 막대는 AI마다 답변에 이 이름이 나온 비율이에요.
          </p>
          {matrixRow ? (
            <ul className="mt-3 space-y-2.5 text-[15px] tabular-nums">
              {matrixRow.cells.map((cell) => {
                const pct = cell.trials > 0 ? Math.round((cell.mentions / cell.trials) * 100) : 0;
                return (
                  <li key={cell.model_id}>
                    <span className="flex justify-between gap-2">
                      <b className="font-semibold">{formatModelSurfaceLabel(cell.model_id)}</b>
                      <span>
                        {cell.trials}번 중 {cell.mentions}번
                      </span>
                    </span>
                    <span aria-hidden="true" className="mt-1 block h-3 rounded-full bg-[#F1E2C3]">
                      <span
                        className="block h-full rounded-full bg-[#8A5A33]"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3">이번 주에는 AI별 결과가 없어요.</p>
          )}
          <a
            href={genrankEntityUrl(brand.genrankSlug)}
            target="_blank"
            rel="noreferrer"
            className="text-link mt-4 inline-block"
          >
            GenRank에서 {brand.name} 원문 보기
          </a>
        </div>

        {flexibilityScore && (
          <div>
            <h2 className="font-serif-kr text-2xl">
              갈아타기 점수 {flexibilityScore.totalScore}점
            </h2>
            <p className="mt-2 break-keep">{FLEXIBILITY_NOTE}</p>
            <dl className="mt-2 divide-y divide-[#E6D6B8] tabular-nums">
              {getFlexibilityParts(flexibilityScore).map((part) => (
                <div key={part.label} className="flex justify-between gap-4 py-2.5">
                  <dt className="break-keep">{part.label}</dt>
                  <dd className="shrink-0 font-semibold">
                    {part.max}점 중 {part.value}점
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      <section className="section-rule grid gap-x-14 gap-y-10 text-base lg:grid-cols-2">
        <div>
          <h2 className="font-serif-kr text-2xl">같이 추천되는 구독</h2>
          {coMentions.length === 0 ? (
            <p className="mt-2">이번 주에는 같이 나온 구독이 없어요.</p>
          ) : (
            <ul className="mt-2 divide-y divide-[#E6D6B8]">
              {coMentions.map(({ other, otherBrand, answers }) => (
                <li key={other.id} className="flex items-center justify-between gap-3">
                  {otherBrand ? (
                    <a
                      href={buildBrandPath(otherBrand.id)}
                      onClick={(e) => handleNavClick(e, buildBrandPath(otherBrand.id), onNavigate)}
                      className="text-link tap-target inline-flex items-center"
                    >
                      {otherBrand.name}
                    </a>
                  ) : (
                    <a
                      href={genrankEntityUrl(other.slug)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link tap-target inline-flex items-center"
                    >
                      {other.name} (GenRank)
                    </a>
                  )}
                  <span className="shrink-0 text-[15px] tabular-nums">답변 {answers}개</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-serif-kr text-2xl">GenRank가 AI에게 물은 질문</h2>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {questions.map((q) => (
              <li key={q.slug} className="flex items-center justify-between gap-4">
                <a
                  href={buildQuestionPath(q.slug)}
                  onClick={(e) => handleNavClick(e, buildQuestionPath(q.slug), onNavigate)}
                  className="tap-target flex min-w-0 flex-1 items-center py-2 leading-snug break-keep hover:underline"
                >
                  {q.text}
                </a>
                <a
                  href={genrankQuestionUrl(q.slug)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${q.text} GenRank 원문`}
                  className="text-link shrink-0 text-sm"
                >
                  GenRank
                </a>
              </li>
            ))}
          </ul>
          <a
            href={buildCategoryPath(brand.genrankCategoryKey)}
            onClick={(e) => handleNavClick(e, buildCategoryPath(brand.genrankCategoryKey), onNavigate)}
            className="text-link tap-target mt-2 inline-flex items-center"
          >
            {category?.nameKo ?? '이 분야'} 순위 모두 보기
          </a>
        </div>
      </section>
    </div>
  );
}
