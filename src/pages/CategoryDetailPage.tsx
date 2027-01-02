import { Fragment } from 'react';
import { AnswerPotatoes } from '../components/AnswerPotatoes';
import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import {
  formatModelSurfaceLabel,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '../engine/aiTax';
import { isUnofficialDomain } from '../engine/audit';
import { describeModelSupport, FLEXIBILITY_NOTE } from '../engine/flexibilityParts';
import type {
  CatalogLedger,
  FlexibilityScore,
  GenRankCategoryKey,
  SnapshotData,
} from '../engine/types';
import { buildBrandPath, buildCategoryPath, buildQuestionPath } from '../router';

export interface CategoryDetailPageProps {
  categoryKey: GenRankCategoryKey;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  flexibilityScores: FlexibilityScore[];
  onNavigate?: (href: string) => void;
}

const ORDERED_CATEGORY_KEYS: readonly GenRankCategoryKey[] = [
  'software-ai-assistants',
  'software-entertainment-videostreaming',
  'software-entertainment-musicstreaming',
  'content-online',
  'services-subscription',
];

const won = (value: number) => `월 ${value.toLocaleString('ko-KR')}원`;

export function CategoryDetailPage({
  categoryKey,
  snapshot,
  catalog,
  flexibilityScores,
  onNavigate,
}: CategoryDetailPageProps) {
  const category = snapshot.categories[categoryKey];
  const scores = flexibilityScores
    .filter((s) => s.genrankCategoryKey === categoryKey)
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  const top = scores.find((s) => s.rank !== null);

  const brandBySlug = new Map(
    catalog.brands
      .filter((b) => b.genrankCategoryKey === categoryKey)
      .map((b) => [b.genrankSlug, b]),
  );

  const hardToMove = scores.find(
    (s) => s.rank !== null && s.rank <= 2 && (s.grade === 'C' || s.grade === 'D'),
  );
  const easyToMove = scores.find((s) => s.isInversionHighlight);

  const surfaces = category.matrix.surfaces;
  const ownRows = category.matrix.rows.filter((r) => brandBySlug.has(r.slug)).slice(0, 12);
  const matrixRows = ownRows.length > 0 ? ownRows : category.matrix.rows.slice(0, 10);

  const nodeById = new Map(category.graph.nodes.map((n) => [n.id, n]));
  const otherRankings = category.rankings.filter((r) => !brandBySlug.has(r.slug)).slice(0, 8);

  const brandLink = (brandId: string, name: string, className = 'text-link') => (
    <a
      href={buildBrandPath(brandId)}
      onClick={(e) => handleNavClick(e, buildBrandPath(brandId), onNavigate)}
      className={className}
    >
      {name}
    </a>
  );

  return (
    <div className="space-y-10 sm:space-y-14">
      <div>
        <PageHeader
          crumbs={[{ label: '분야별 순위', href: '/categories' }]}
          here={category.nameKo}
          title={
            top ? `${category.nameKo}, AI는 ${top.brandName} 추천을 가장 많이 해요` : category.nameKo
          }
          weekStart={snapshot.weekStart}
          methodologyVersion={snapshot.methodologyVersion}
          catalogCheckedAt={catalog.catalogCheckedAt}
          genrankHref={genrankCategoryUrl(categoryKey)}
          art={
            top && (
              <MiniPotato
                peeledPct={(1 - top.bestPriceKrw / Math.max(1, top.directPriceKrw)) * 100}
              />
            )
          }
          onNavigate={onNavigate}
        >
          {hardToMove && easyToMove && (
            <p>
              {hardToMove.rank}위 {brandLink(hardToMove.brandId, hardToMove.brandName)}보다{' '}
              {easyToMove.rank}위 {brandLink(easyToMove.brandId, easyToMove.brandName)} 쪽이 할인받을
              곳이 더 많아요. 갈아타기 점수로 {hardToMove.totalScore}점과 {easyToMove.totalScore}
              점이에요.
            </p>
          )}
        </PageHeader>

        <nav aria-label="다른 분야" className="mt-6 flex flex-wrap gap-2">
          {ORDERED_CATEGORY_KEYS.map((key) => {
            const other = snapshot.categories[key];
            if (!other) return null;
            const href = buildCategoryPath(key);
            return (
              <a
                key={key}
                href={href}
                aria-current={key === categoryKey ? 'page' : undefined}
                onClick={(e) => handleNavClick(e, href, onNavigate)}
                className="chip"
              >
                {other.nameKo}
              </a>
            );
          })}
        </nav>
      </div>

      <section className="section-rule text-base">
        <h2 className="font-serif-kr text-2xl">추천 순위와 가장 싼 공식 가격</h2>
        <p className="mt-2 text-[15px] text-[#6B4B2E] break-keep">
          한 달씩 결제할 때 가격이에요. 껍질이 많이 벗겨질수록 정가보다 많이 싸져요.
        </p>
        <ol className="mt-3 divide-y divide-[#E6D6B8]">
          {scores.map((s) => {
            const previousRank = s.previousRank;
            return (
              <li key={s.brandId} className="flex items-center gap-3 py-3 sm:gap-5">
                <span className="font-jua w-9 shrink-0 text-lg whitespace-nowrap tabular-nums sm:w-12 sm:text-xl">
                  {s.rank ? `${s.rank}위` : '-'}
                </span>
                <MiniPotato
                  peeledPct={Math.max(0, (1 - s.bestPriceKrw / Math.max(1, s.directPriceKrw)) * 100)}
                  className="w-12 shrink-0 sm:w-[72px]"
                />
                <div className="min-w-0 flex-1 break-keep">
                  <p className="font-semibold">
                    {brandLink(s.brandId, s.brandName, 'hover:underline')}
                    {s.rank && previousRank && previousRank !== s.rank ? (
                      <span
                        className={`ml-2 text-[15px] font-medium whitespace-nowrap ${previousRank > s.rank ? 'text-[#4B6F1B]' : 'text-[#A9311D]'}`}
                      >
                        지난주 {previousRank}위
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[15px] text-[#6B4B2E] tabular-nums">
                    {describeModelSupport(s.supportedModels, s.totalModels)}, 갈아타기 점수 {s.totalScore}점{' '}
                    <a
                      href={genrankEntityUrl(s.genrankSlug)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${s.brandName} GenRank 원문`}
                      className="text-link text-sm whitespace-nowrap"
                    >
                      GenRank 원문
                    </a>
                  </p>
                </div>
                <p className="shrink-0 text-right tabular-nums">
                  {s.bestPriceKrw < s.directPriceKrw && (
                    <s className="block text-sm text-[#80603F]">{won(s.directPriceKrw)}</s>
                  )}
                  <span className="font-jua text-lg whitespace-nowrap sm:text-xl">
                    {won(s.bestPriceKrw)}
                  </span>
                </p>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-[#6B4B2E] break-keep">
          갈아타기 점수는 {FLEXIBILITY_NOTE}
        </p>

        {otherRankings.length > 0 && (
          <div className="mt-5">
            <h3 className="font-semibold">아직 요금을 넣지 않은 구독의 순위</h3>
            <p className="mt-1 leading-loose">
              {otherRankings.map((r, index) => (
                <Fragment key={r.id}>
                  {index > 0 && ', '}
                  <span className="whitespace-nowrap">
                    {r.rank}위{' '}
                    <a
                      href={genrankEntityUrl(r.slug)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link"
                    >
                      {r.name}
                    </a>
                  </span>
                </Fragment>
              ))}
            </p>
          </div>
        )}
      </section>

      <section className="section-rule text-base">
        <h2 className="font-serif-kr text-2xl">어떤 AI가 어떤 구독을 말했을까요?</h2>
        <p className="mt-2 text-[15px] text-[#6B4B2E] break-keep">
          AI마다 답변에 이름이 나온 비율이에요. 색이 진할수록 자주 말했어요.
        </p>
        <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="AI별 언급 비율 표">
          <table className="w-full min-w-[680px] table-fixed border-separate border-spacing-1 text-[15px] tabular-nums">
            <thead>
              <tr>
                <th scope="col" className="w-36 pr-3 text-left font-semibold">
                  구독
                </th>
                {surfaces.map((surfaceId) => (
                  <th key={surfaceId} scope="col" className="pb-1 text-sm font-semibold">
                    {formatModelSurfaceLabel(surfaceId)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrixRows.map((row) => {
                const matched = brandBySlug.get(row.slug);
                return (
                  <tr key={row.id}>
                    <th scope="row" className="pr-3 text-left font-semibold whitespace-nowrap">
                      {matched ? brandLink(matched.id, matched.name, 'hover:underline') : row.name}
                    </th>
                    {surfaces.map((surfaceId) => {
                      const cell = row.cells.find((c) => c.model_id === surfaceId);
                      const pct =
                        cell && cell.trials > 0
                          ? Math.round((cell.mentions / cell.trials) * 100)
                          : null;
                      return (
                        <td
                          key={surfaceId}
                          title={cell ? `${cell.trials}번 중 ${cell.mentions}번` : undefined}
                          className="h-10 rounded-lg text-center"
                          style={{
                            backgroundColor: `color-mix(in srgb, #6B4322 ${(pct ?? 0) * 0.52}%, #F1E2C3)`,
                          }}
                        >
                          {pct === null ? '-' : `${pct}%`}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section-rule text-base">
        <h2 className="font-serif-kr text-2xl">GenRank가 AI에게 물은 질문 {category.questionsTotal}개</h2>
        <p className="mt-2 text-[15px] text-[#6B4B2E] break-keep">
          감자 하나가 AI 답변 하나예요. 껍질이 벗겨진 감자는 공식 할인 상품을 알려준 답변이에요.
        </p>
        <ul className="mt-3 divide-y divide-[#E6D6B8]">
          {category.questions.map((q) => {
            const href = buildQuestionPath(q.slug);
            return (
              <li
                key={q.slug}
                className="flex flex-col gap-x-6 gap-y-1 py-3 sm:flex-row sm:items-center"
              >
                <a
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="min-w-0 flex-1 leading-snug break-keep hover:underline"
                >
                  {q.text}
                  {q.status === 'retired' && (
                    <span className="text-sm text-[#80603F]"> (지금은 묻지 않는 질문)</span>
                  )}
                </a>
                <span className="flex items-center justify-between gap-5">
                  {q.audit && (
                    <AnswerPotatoes
                      total={q.audit.totalResponses}
                      mentioned={q.audit.officialRouteMentions}
                      className="w-[22px] sm:w-7"
                    />
                  )}
                  <a
                    href={genrankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${q.text} GenRank 원문`}
                    className="text-link text-sm whitespace-nowrap"
                  >
                    GenRank 원문
                  </a>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section-rule grid gap-x-14 gap-y-10 text-base lg:grid-cols-2">
        <div>
          <h2 className="font-serif-kr text-2xl">자주 같이 추천되는 구독</h2>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {category.graph.edges.slice(0, 8).map((edge) => {
              const pair = [nodeById.get(edge.a), nodeById.get(edge.b)];
              return (
                <li key={`${edge.a}-${edge.b}`} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 break-keep">
                    {pair.map((node, index) => {
                      const brand = node && brandBySlug.get(node.slug);
                      return (
                        <Fragment key={index}>
                          {index > 0 && ', '}
                          {brand
                            ? brandLink(
                                brand.id,
                                brand.name,
                                'text-link tap-target inline-flex items-center',
                              )
                            : (node?.name ?? '이름 없음')}
                        </Fragment>
                      );
                    })}
                  </span>
                  <span className="shrink-0 text-[15px] tabular-nums">답변 {edge.answers}개</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <h2 className="font-serif-kr text-2xl">AI가 근거로 든 사이트</h2>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {category.citations.domains.slice(0, 8).map((dom) => (
              <li key={dom.domain} className="flex min-h-11 items-center justify-between gap-3">
                <span className="min-w-0 break-all">
                  {dom.domain}
                  {isUnofficialDomain(dom.domain) && (
                    <span className="ml-2 text-[15px] font-semibold text-[#A9311D]">
                      공식 판매처 아님
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[15px] tabular-nums">답변 {dom.responses}개</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-[#6B4B2E]">
            근거를 밝힌 답변 {category.citations.answers}개를 살펴본 결과예요.
          </p>
        </div>
      </section>
    </div>
  );
}
