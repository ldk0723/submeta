import type { MouseEvent } from 'react';
import {
  formatModelSurfaceLabel,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '../engine/aiTax';
import { CARRIER_LABELS, CATEGORY_META } from '../engine/catalog';
import { getBrandDirectPriceKrw, optimizeBundle, resolveOfferPrice } from '../engine/optimizer';
import type {
  Carrier,
  CatalogLedger,
  FlexibilityScore,
  SnapshotData,
  UserConstraints,
} from '../engine/types';
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
} from '../router';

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

function handleNavClick(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  onNavigate?: (href: string) => void,
) {
  if (
    !onNavigate ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  onNavigate(href);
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
      <div className="rounded-2xl bg-[#FFFDF7] p-6">
        <p className="text-base font-bold text-[#3A2415]">브랜드 정보를 찾을 수 없습니다.</p>
        <a
          href="/brands"
          onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
          className="mt-3 inline-flex text-[13px] font-bold text-[#3A2415] underline"
        >
          브랜드 목록으로 →
        </a>
      </div>
    );
  }

  const category = snapshot.categories[brand.genrankCategoryKey];
  const ranking = category?.rankings.find((r) => r.slug === brand.genrankSlug);
  const matrixRow = category?.matrix.rows.find((r) => r.slug === brand.genrankSlug);
  const directPriceKrw = getBrandDirectPriceKrw(brand.id, fxRate, catalog);
  const iosExtraKrw =
    brand.iosPriceKrw && brand.iosPriceKrw > directPriceKrw
      ? brand.iosPriceKrw - directPriceKrw
      : 0;

  const carrierComparisons = CARRIERS.map((carrier) => {
    const baseOpt = optimizeBundle(
      [brand.id],
      {
        ...constraints,
        carrier,
        allowAds: true,
        allowContract: false,
        allowAnnual: false,
        uplusVip: false,
      },
      catalog,
      snapshot,
    );
    const flexOpt = optimizeBundle(
      [brand.id],
      {
        ...constraints,
        carrier,
        allowAds: true,
        allowContract: true,
        allowAnnual: true,
        uplusVip: carrier === 'LGU',
      },
      catalog,
      snapshot,
    );
    return {
      carrier,
      label: CARRIER_LABELS[carrier],
      baseOpt,
      flexOpt,
    };
  });

  const matchingOffers = catalog.offers
    .filter((o) => o.covers.includes(brand.id))
    .map((offer) => {
      const resolved = resolveOfferPrice(offer, {
        ...constraints,
        fxRate,
      });
      return { offer, effectivePriceKrw: resolved.priceKrw };
    })
    .sort((a, b) => a.effectivePriceKrw - b.effectivePriceKrw);

  const nodeBySlug = new Map(category?.graph.nodes.map((n) => [n.slug, n]) ?? []);
  const nodeById = new Map(category?.graph.nodes.map((n) => [n.id, n]) ?? []);
  const brandNode = nodeBySlug.get(brand.genrankSlug);
  const coMentions = brandNode
    ? (category?.graph.edges ?? [])
        .filter((e) => e.a === brandNode.id || e.b === brandNode.id)
        .map((e) => {
          const otherId = e.a === brandNode.id ? e.b : e.a;
          const otherNode = nodeById.get(otherId);
          const otherBrand = otherNode
            ? catalog.brands.find(
                (b) =>
                  b.genrankCategoryKey === brand.genrankCategoryKey &&
                  b.genrankSlug === otherNode.slug,
              )
            : undefined;
          return {
            key: `${e.a}-${e.b}`,
            name: otherBrand?.name ?? otherNode?.name ?? otherId,
            brandId: otherBrand?.id ?? null,
            slug: otherNode?.slug ?? null,
            answers: e.answers,
          };
        })
        .sort((a, b) => b.answers - a.answers)
        .slice(0, 6)
    : [];

  const mvnoGuide = catalog.mvnoGuides[brand.id];
  const categoryQuestions = category?.questions.slice(0, 5) ?? [];
  const rankDelta =
    ranking && typeof ranking.previous_rank === 'number'
      ? ranking.previous_rank - ranking.rank
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-7">
        <nav aria-label="현재 위치" className="text-[13px] text-[#6B4B2E]">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', onNavigate)}
            className="font-semibold hover:text-[#3A2415] hover:underline"
          >
            홈
          </a>
          <span className="mx-1.5">/</span>
          <a
            href="/brands"
            onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
            className="font-semibold hover:text-[#3A2415] hover:underline"
          >
            브랜드
          </a>
          <span className="mx-1.5">/</span>
          <span className="font-bold text-[#3A2415]">{brand.name}</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-full">
            <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap">
              <a
                href={buildCategoryPath(brand.genrankCategoryKey)}
                onClick={(e) =>
                  handleNavClick(
                    e,
                    buildCategoryPath(brand.genrankCategoryKey),
                    onNavigate,
                  )
                }
                className="shrink-0 whitespace-nowrap rounded border border-[#E6D6B8] bg-[#FFFDF7] px-2.5 py-0.5 text-[13px] font-bold text-[#6B4B2E] hover:border-[#80603F] hover:text-[#3A2415]"
              >
                {CATEGORY_META[brand.uiCategory].label}
              </a>
              <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold text-[#6B4B2E] tabular-nums">
                측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
              </span>
            </div>

            <h1 className="font-serif-kr mt-2 text-2xl font-bold tracking-tight text-[#3A2415] sm:text-3xl">
              {brand.name}
            </h1>
            <p className="mt-1 text-base text-[#6B4B2E]">
              {brand.tierLabel} · 요금 확인일 {catalog.catalogCheckedAt}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAddBrandAndGoHome(brand.id)}
              className="tap-target cursor-pointer whitespace-nowrap rounded-xl bg-[#3A2415] px-4 py-2.5 text-[13px] font-bold text-[#FCF5E3] transition-colors hover:bg-[#573620]"
            >
              홈 계산기에 담고 조합하기
            </button>
            <a
              href={genrankEntityUrl(brand.genrankSlug)}
              target="_blank"
              rel="noreferrer"
              className="tap-target inline-flex items-center whitespace-nowrap rounded-xl border border-[#3A2415] bg-[#FFFDF7] px-4 py-2.5 text-[13px] font-bold text-[#3A2415] hover:bg-[#F1E2C3]"
            >
              GenRank 원문 ↗
            </a>
          </div>
        </div>

        <div className="mt-4 flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E6D6B8] pt-3 text-[13px]">
          <a
            href={brand.officialUrl}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 whitespace-nowrap font-bold text-[#3A2415] hover:underline"
          >
            공식 사이트 ↗
          </a>
          {brand.cancelUrl && (
            <a
              href={brand.cancelUrl}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 whitespace-nowrap font-bold text-[#6B4B2E] hover:text-[#3A2415] hover:underline"
            >
              해지 안내 ↗
            </a>
          )}
          <a
            href={buildCategoryPath(brand.genrankCategoryKey)}
            onClick={(e) =>
              handleNavClick(
                e,
                buildCategoryPath(brand.genrankCategoryKey),
                onNavigate,
              )
            }
            className="font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
          >
            {category?.nameKo ?? '소속 분야'} 순위 보기 →
          </a>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#6B4B2E]">AI 추천 순위</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            {ranking ? `#${ranking.rank}` : '순위 외'}
          </p>
          {rankDelta !== 0 && (
            <p
              className={`mt-0.5 text-[13px] font-bold ${
                rankDelta > 0 ? 'text-[#3A2415]' : 'text-[#A9311D]'
              }`}
            >
              지난주 대비 {rankDelta > 0 ? `↑${rankDelta}` : `↓${Math.abs(rankDelta)}`}
            </p>
          )}
        </div>
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#6B4B2E]">모델 합의</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            {flexibilityScore
              ? `${flexibilityScore.supportedModels}/${flexibilityScore.totalModels}`
              : '—'}
          </p>
          <p className="mt-0.5 text-[13px] text-[#6B4B2E]">지지 모델 수</p>
        </div>
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#6B4B2E]">구독 유연성</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            {flexibilityScore
              ? `${flexibilityScore.grade} · ${flexibilityScore.totalScore}`
              : '—'}
          </p>
          <p className="mt-0.5 text-[13px] text-[#6B4B2E]">100점 만점</p>
        </div>
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#6B4B2E]">웹 직구독 정가</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            월 {directPriceKrw.toLocaleString('ko-KR')}원
          </p>
          {iosExtraKrw > 0 ? (
            <p className="mt-0.5 text-[13px] font-bold text-[#6B4B2E]">
              앱스토어 +{iosExtraKrw.toLocaleString('ko-KR')}원
            </p>
          ) : (
            <p className="mt-0.5 text-[13px] text-[#6B4B2E]">
              1$≈{Math.round(fxRate).toLocaleString('ko-KR')}원 기준
            </p>
          )}
        </div>
      </section>

      {/* 4-Carrier Comparison */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif-kr text-xl font-bold text-[#3A2415]">
              통신사별 공식 최저가 비교
            </h2>
            <p className="mt-1 text-[13px] text-[#6B4B2E]">
              알뜰폰·SKT·KT·LG U+ 기준 무약정 최저가와 약정·연간·VIP 포함 최저가입니다.
            </p>
          </div>
          <span className="text-[13px] font-semibold text-[#6B4B2E] tabular-nums">
            확인일 {catalog.catalogCheckedAt}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {carrierComparisons.map((item) => {
            const bestBase = item.baseOpt.chosenOffers[0];
            const bestFlex = item.flexOpt.chosenOffers[0];
            const hasLowerFlex =
              item.flexOpt.optimalTotalKrw < item.baseOpt.optimalTotalKrw;
            return (
              <div
                key={item.carrier}
                className="flex flex-col justify-between rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4"
              >
                <div>
                  <p className="text-[13px] font-bold text-[#3A2415]">
                    {item.label}
                  </p>
                  <p className="font-display mt-2 text-2xl font-bold text-[#3A2415] tabular-nums">
                    월 {item.baseOpt.optimalTotalKrw.toLocaleString('ko-KR')}원
                  </p>
                  <p className="mt-1 text-[13px] text-[#6B4B2E] break-keep">
                    무약정: {bestBase ? `${bestBase.offer.hubName} · ${bestBase.offer.name}` : '직구독'}
                  </p>
                  {hasLowerFlex && bestFlex && (
                    <p className="mt-2 rounded-lg border border-[#CDB48F] bg-[#F1E2C3] px-2.5 py-1.5 text-[13px] font-bold text-[#3A2415] tabular-nums break-keep">
                      약정·연간·VIP 시 월{' '}
                      {item.flexOpt.optimalTotalKrw.toLocaleString('ko-KR')}원 (
                      {bestFlex.offer.hubName})
                    </p>
                  )}
                </div>
                {bestBase && (
                  <a
                    href={bestBase.offer.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 text-[13px] font-bold text-[#6B4B2E] underline underline-offset-2"
                  >
                    공식 안내 확인 ↗
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* All Official Offers */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <h2 className="font-serif-kr text-xl font-bold text-[#3A2415]">
          적용 가능한 공식 경로 ({matchingOffers.length}건)
        </h2>
        <div className="mt-4 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
          {matchingOffers.map(({ offer, effectivePriceKrw }) => (
            <div
              key={offer.id}
              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
                  <span className="shrink-0 whitespace-nowrap rounded bg-[#3A2415] px-2 py-0.5 text-[13px] font-bold text-[#FCF5E3]">
                    {offer.hubName}
                  </span>
                  {offer.carriers && (
                    <span className="shrink-0 whitespace-nowrap rounded border border-[#E6D6B8] bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-semibold text-[#3A2415]">
                      {offer.carriers.map((c) => CARRIER_LABELS[c]).join('·')}
                    </span>
                  )}
                  {offer.hasAds && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-semibold text-[#6B4B2E]">
                      광고 포함
                    </span>
                  )}
                  {offer.requiresContract && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-bold text-[#6B4B2E]">
                      12개월 약정
                    </span>
                  )}
                  {offer.requiresAnnual && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-[#FBE6DC] px-2 py-0.5 text-[13px] font-bold text-[#A9311D]">
                      연간 환산
                    </span>
                  )}
                  {offer.requiresStudent && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-bold text-[#6B4B2E]">
                      대학생
                    </span>
                  )}
                  {offer.requiresNaverClub && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-bold text-[#6B4B2E]">
                      2004~2008년생
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-base font-bold text-[#3A2415] break-keep">
                  {offer.name}
                </p>
                <p className="mt-0.5 text-[13px] text-[#6B4B2E] break-keep">
                  포함:{' '}
                  {offer.covers.map((cid, idx) => {
                    const cb = catalog.brands.find((b) => b.id === cid);
                    return (
                      <span key={cid}>
                        {idx > 0 ? ' + ' : ''}
                        {cb ? (
                          <a
                            href={buildBrandPath(cb.id)}
                            onClick={(e) =>
                              handleNavClick(e, buildBrandPath(cb.id), onNavigate)
                            }
                            className="font-semibold text-[#3A2415] underline decoration-[#E6D6B8] underline-offset-2 hover:text-[#80603F]"
                          >
                            {cb.name}
                          </a>
                        ) : (
                          cid
                        )}
                      </span>
                    );
                  })}
                  {offer.note ? ` · ${offer.note}` : ''}
                </p>
              </div>
              <div className="shrink-0 text-left sm:text-right tabular-nums">
                <p className="font-display text-lg font-bold text-[#3A2415]">
                  월 {effectivePriceKrw.toLocaleString('ko-KR')}원
                </p>
                <div className="mt-1 flex items-center gap-2 text-[13px] text-[#6B4B2E] sm:justify-end">
                  <span>{offer.checkedAt}</span>
                  <a
                    href={offer.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#6B4B2E] hover:underline"
                  >
                    안내 ↗
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Model Mentions & Flexibility Axes */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
            AI 모델별 언급 비율
          </h2>
          {matrixRow ? (
            <ul className="mt-3 space-y-2.5 text-[13px] tabular-nums">
              {matrixRow.cells.map((cell) => {
                const pct =
                  cell.trials > 0
                    ? Math.round((cell.mentions / cell.trials) * 100)
                    : 0;
                return (
                  <li key={cell.model_id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#3A2415]">
                        {formatModelSurfaceLabel(cell.model_id)}
                      </span>
                      <span className="text-[#6B4B2E]">
                        {cell.mentions}/{cell.trials} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1E2C3]">
                      <div
                        className="h-full rounded-full bg-[#3A2415]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-[#6B4B2E]">
              이번 주 매트릭스에 집계된 모델별 언급 행이 없습니다.
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
            유연성 점수 세부 ({flexibilityScore?.grade ?? '—'})
          </h2>
          {flexibilityScore ? (
            <dl className="mt-3 space-y-2 text-[13px] tabular-nums">
              {[
                ['경유 개방성', flexibilityScore.routeOpenness, 25],
                ['티어·해지 유연성', flexibilityScore.tierAndFlexibility, 20],
                ['공식 공유·웹 결제', flexibilityScore.legalSharingAndWeb, 15],
                ['AI 합의·순위 안정성', flexibilityScore.aiConsensusStability, 20],
                ['AI 대비 실효 절감', flexibilityScore.aiVsValueGap, 20],
              ].map(([label, score, max]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-2"
                >
                  <dt className="font-semibold text-[#3A2415]">{label}</dt>
                  <dd className="font-bold text-[#3A2415]">
                    {score} / {max}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-[13px] text-[#6B4B2E]">점수 정보 없음</p>
          )}
        </div>
      </section>

      {/* MVNO Guide, Co-mentions & Related Questions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {mvnoGuide && (
            <div className="rounded-2xl border border-[#CDB48F] bg-[#F1E2C3] p-5 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#3A2415]">
                  {mvnoGuide.title}
                </h2>
                <a
                  href={mvnoGuide.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-bold text-[#3A2415] underline"
                >
                  안내 ↗
                </a>
              </div>
              <p className="mt-2 leading-relaxed text-[#3A2415] break-keep">
                {mvnoGuide.summary}
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-[#FFFDF7] p-5">
            <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
              함께 언급된 대안 서비스
            </h2>
            {coMentions.length === 0 ? (
              <p className="mt-2 text-[13px] text-[#6B4B2E]">
                연결된 동반언급 항목이 없습니다.
              </p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {coMentions.map((item) => (
                  <li key={item.key}>
                    {item.brandId ? (
                      <a
                        href={buildBrandPath(item.brandId)}
                        onClick={(e) =>
                          handleNavClick(e, buildBrandPath(item.brandId!), onNavigate)
                        }
                        className="tap-target inline-flex items-center gap-1 rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 py-2 text-[13px] font-bold text-[#3A2415] tabular-nums hover:border-[#80603F] hover:text-[#80603F]"
                      >
                        <span>{item.name}</span>
                        <span className="text-[#6B4B2E]">({item.answers}건)</span>
                      </a>
                    ) : item.slug ? (
                      <a
                        href={genrankEntityUrl(item.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="tap-target inline-flex items-center gap-1 rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 py-2 text-[13px] font-semibold text-[#3A2415] tabular-nums hover:border-[#80603F]"
                      >
                        <span>{item.name}</span>
                        <span className="text-[#6B4B2E]">({item.answers}건) ↗</span>
                      </a>
                    ) : (
                      <span className="inline-flex min-h-[44px] items-center rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 py-2 text-[13px] text-[#6B4B2E]">
                        {item.name} ({item.answers}건)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
            관련 측정 질문
          </h2>
          <ul className="mt-3 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
            {categoryQuestions.map((q) => (
              <li
                key={q.slug}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
              >
                <a
                  href={buildQuestionPath(q.slug)}
                  onClick={(e) =>
                    handleNavClick(e, buildQuestionPath(q.slug), onNavigate)
                  }
                  className="min-w-0 flex-1 font-bold text-[#3A2415] break-keep hover:text-[#80603F] hover:underline"
                >
                  {q.text}
                </a>
                <a
                  href={genrankQuestionUrl(q.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-bold text-[#3A2415] hover:underline"
                >
                  GenRank ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
