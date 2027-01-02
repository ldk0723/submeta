import type { MouseEvent } from 'react';
import {
  formatModelSurfaceLabel,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '../engine/aiTax';
import { isUnofficialDomain } from '../engine/audit';
import type {
  CatalogLedger,
  FlexibilityScore,
  GenRankCategoryKey,
  SnapshotData,
} from '../engine/types';
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
} from '../router';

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

function gradeBadgeClass(grade: string): string {
  if (grade === 'S' || grade === 'A') {
    return 'border-[#CDB48F] bg-[#F1E2C3] text-[#3A2415]';
  }
  if (grade === 'B') {
    return 'border-[#E6D6B8] bg-[#F1E2C3] text-[#6B4B2E]';
  }
  return 'border-[#CDB48F] bg-[#FFFDF7] text-[#80603F]';
}

export function CategoryDetailPage({
  categoryKey,
  snapshot,
  catalog,
  flexibilityScores,
  onNavigate,
}: CategoryDetailPageProps) {
  const category = snapshot.categories[categoryKey];
  const catScores = flexibilityScores
    .filter((s) => s.genrankCategoryKey === categoryKey)
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

  const brandBySlug = new Map(
    catalog.brands
      .filter((b) => b.genrankCategoryKey === categoryKey)
      .map((b) => [b.genrankSlug, b]),
  );

  const rigidTop = catScores.find(
    (s) => s.rank !== null && s.rank <= 2 && (s.grade === 'C' || s.grade === 'D'),
  );
  const inversionAlt = catScores.find((s) => s.isInversionHighlight);

  const surfaces = category.matrix.surfaces;
  const matrixRows = category.matrix.rows
    .filter((r) => brandBySlug.has(r.slug))
    .slice(0, 12);
  const fallbackMatrixRows =
    matrixRows.length > 0 ? matrixRows : category.matrix.rows.slice(0, 10);

  const nodeById = new Map(category.graph.nodes.map((n) => [n.id, n]));
  const extraRankings = category.rankings
    .filter((r) => !brandBySlug.has(r.slug))
    .slice(0, 8);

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
            href="/categories"
            onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
            className="font-semibold hover:text-[#3A2415] hover:underline"
          >
            분야별 순위
          </a>
          <span className="mx-1.5">/</span>
          <span className="font-bold text-[#3A2415]">{category.nameKo}</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif-kr mt-1 text-2xl font-bold tracking-tight text-[#3A2415] sm:text-3xl">
              {category.nameKo}
            </h1>
            <p className="mt-1.5 text-[13px] font-semibold text-[#6B4B2E] tabular-nums">
              측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion}) · 요금 확인일: {catalog.catalogCheckedAt}
            </p>
          </div>
          <a
            href={genrankCategoryUrl(categoryKey)}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex items-center rounded-xl border border-[#3A2415] bg-[#FFFDF7] px-4 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:bg-[#3A2415] hover:text-[#FCF5E3]"
          >
            GenRank 분야 원문 ↗
          </a>
        </div>

        <div className="mt-4 flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar border-t border-[#E6D6B8] pt-4 sm:flex-wrap sm:gap-2">
          {ORDERED_CATEGORY_KEYS.map((key) => {
            const meta = snapshot.categories[key];
            if (!meta) return null;
            const active = key === categoryKey;
            const href = buildCategoryPath(key);
            return (
              <a
                key={key}
                href={href}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => handleNavClick(e, href, onNavigate)}
                className={`tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-colors ${
                  active
                    ? 'border-[#3A2415] bg-[#3A2415] text-[#FCF5E3]'
                    : 'border-[#E6D6B8] bg-[#FFFDF7] text-[#6B4B2E] hover:border-[#80603F] hover:text-[#3A2415]'
                }`}
              >
                {meta.nameKo}
              </a>
            );
          })}
        </div>
      </section>

      {/* Inversion Callout */}
      {rigidTop && inversionAlt && (
        <section
          aria-label="유연성 역전 비교"
          className="flex flex-col gap-3 rounded-2xl border border-[#3A2415] bg-[#3A2415] p-5 text-sm text-[#FCF5E3] sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="break-keep">
            <span className="font-mono-label mr-2 text-[13px] font-bold text-[#FCF5E3]">
              순위와 혜택이 달라요
            </span>
            상위 #{rigidTop.rank}{' '}
            <a
              href={buildBrandPath(rigidTop.brandId)}
              onClick={(e) =>
                handleNavClick(e, buildBrandPath(rigidTop.brandId), onNavigate)
              }
              className="font-bold underline underline-offset-4"
            >
              {rigidTop.brandName}
            </a>
            는 [{rigidTop.grade} · {rigidTop.totalScore}점]인 반면, #{inversionAlt.rank}{' '}
            <a
              href={buildBrandPath(inversionAlt.brandId)}
              onClick={(e) =>
                handleNavClick(e, buildBrandPath(inversionAlt.brandId), onNavigate)
              }
              className="font-bold text-[#FCF5E3] underline underline-offset-4"
            >
              {inversionAlt.brandName}
            </a>
            는 [{inversionAlt.grade} · {inversionAlt.totalScore}점]으로 공식 할인 경로가 넓습니다.
          </p>
          <a
            href={buildBrandPath(inversionAlt.brandId)}
            onClick={(e) =>
              handleNavClick(e, buildBrandPath(inversionAlt.brandId), onNavigate)
            }
            className="tap-target inline-flex shrink-0 items-center justify-center rounded-xl bg-[#FCF5E3] px-4 py-2 text-[13px] font-bold text-[#3A2415] hover:bg-[#F1E2C3]"
          >
            {inversionAlt.brandName} 경로 확인 →
          </a>
        </section>
      )}

      {/* Catalog Brands Ranking & Flexibility */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-serif-kr text-xl font-bold text-[#3A2415]">
            등록 브랜드 순위 · 공식 최저가
          </h2>
          <span className="text-[13px] font-semibold text-[#6B4B2E] tabular-nums">
            {catScores.length}개 브랜드 (알뜰폰 기준)
          </span>
        </div>

        {/* Mobile Cards */}
        <div className="mt-4 space-y-2.5 md:hidden">
          {catScores.map((s) => {
            const brandHref = buildBrandPath(s.brandId);
            return (
              <div
                key={s.brandId}
                className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#6B4B2E] tabular-nums">
                        #{s.rank ?? '-'}
                      </span>
                      <a
                        href={brandHref}
                        onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                        className="text-base font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                      >
                        {s.brandName}
                      </a>
                    </div>
                    <p className="mt-1 text-[13px] text-[#6B4B2E] tabular-nums">
                      모델 합의 {s.supportedModels}/{s.totalModels}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 text-[13px] font-bold tabular-nums ${gradeBadgeClass(
                      s.grade,
                    )}`}
                  >
                    {s.grade} · {s.totalScore}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-[13px] tabular-nums">
                  <span className="font-display text-base font-bold text-[#3A2415]">
                    최적 월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                  </span>
                  <a
                    href={genrankEntityUrl(s.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#3A2415] hover:underline"
                  >
                    GenRank ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#3A2415] text-[13px] font-bold text-[#6B4B2E]">
                <th className="py-2.5 pr-4">AI 순위</th>
                <th className="py-2.5 pr-4">브랜드</th>
                <th className="py-2.5 pr-4">모델 합의</th>
                <th className="py-2.5 pr-4">유연성 등급</th>
                <th className="py-2.5 pr-4">직구독 정가</th>
                <th className="py-2.5 pr-4">공식 최저가</th>
                <th className="py-2.5 text-right">출처</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6D6B8] tabular-nums">
              {catScores.map((s) => {
                const brandHref = buildBrandPath(s.brandId);
                return (
                  <tr key={s.brandId} className="hover:bg-white/70">
                    <td className="py-3 pr-4 font-display font-bold text-[#6B4B2E]">
                      #{s.rank ?? '-'}
                    </td>
                    <td className="py-3 pr-4 font-bold text-[#3A2415]">
                      <a
                        href={brandHref}
                        onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                        className="hover:text-[#80603F] hover:underline hover:underline-offset-4"
                      >
                        {s.brandName}
                      </a>
                    </td>
                    <td className="py-3 pr-4 text-[13px] font-semibold text-[#6B4B2E]">
                      {s.supportedModels}/{s.totalModels}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[13px] font-bold ${gradeBadgeClass(
                          s.grade,
                        )}`}
                      >
                        {s.grade} · {s.totalScore}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-[#6B4B2E]">
                      월 {s.directPriceKrw.toLocaleString('ko-KR')}원
                    </td>
                    <td className="py-3 pr-4 font-display font-bold text-[#3A2415]">
                      월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                    </td>
                    <td className="py-3 text-right text-[13px]">
                      <a
                        href={genrankEntityUrl(s.genrankSlug)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[#3A2415] hover:underline"
                      >
                        GenRank ↗
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {extraRankings.length > 0 && (
          <div className="mt-5 border-t border-[#E6D6B8] pt-4">
            <h3 className="text-[13px] font-bold text-[#6B4B2E]">
              요금 원장 외 GenRank 상위 순위
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {extraRankings.map((r) => (
                <a
                  key={r.id}
                  href={genrankEntityUrl(r.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className="tap-target inline-flex items-center gap-1 rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 py-2 text-[13px] font-semibold text-[#3A2415] tabular-nums hover:border-[#80603F] hover:text-[#80603F]"
                >
                  <span className="text-[#6B4B2E]">#{r.rank}</span>
                  <span>{r.name}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* AI Model Support Matrix */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif-kr text-xl font-bold text-[#3A2415]">
              AI 모델별 언급 매트릭스
            </h2>
            <p className="mt-1 text-[13px] text-[#6B4B2E]">
              측정 모델 {surfaces.length}종의 응답 횟수 대비 언급 횟수 (언급/시도)
            </p>
          </div>
          <a
            href={genrankCategoryUrl(categoryKey)}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] font-bold text-[#3A2415] underline underline-offset-2"
          >
            원본 매트릭스 근거 ↗
          </a>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b-2 border-[#3A2415] font-bold text-[#6B4B2E]">
                <th className="py-2.5 pr-4">브랜드</th>
                {surfaces.map((surfaceId) => (
                  <th key={surfaceId} className="px-2 py-2.5 text-center whitespace-nowrap">
                    {formatModelSurfaceLabel(surfaceId)}
                  </th>
                ))}
                <th className="py-2.5 pl-3 text-right whitespace-nowrap">합계</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6D6B8] tabular-nums">
              {fallbackMatrixRows.map((row) => {
                const matched = brandBySlug.get(row.slug);
                return (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-bold text-[#3A2415] whitespace-nowrap">
                      {matched ? (
                        <a
                          href={buildBrandPath(matched.id)}
                          onClick={(e) =>
                            handleNavClick(e, buildBrandPath(matched.id), onNavigate)
                          }
                          className="hover:text-[#80603F] hover:underline"
                        >
                          {matched.name}
                        </a>
                      ) : (
                        row.name
                      )}
                    </td>
                    {surfaces.map((surfaceId) => {
                      const cell = row.cells.find((c) => c.model_id === surfaceId);
                      if (!cell || cell.trials === 0) {
                        return (
                          <td key={surfaceId} className="px-2 py-2.5 text-center text-[#6B4B2E]">
                            —
                          </td>
                        );
                      }
                      const pct = Math.round((cell.mentions / cell.trials) * 100);
                      return (
                        <td
                          key={surfaceId}
                          className={`px-2 py-2.5 text-center font-semibold ${
                            cell.mentions > 0 ? 'text-[#3A2415]' : 'text-[#6B4B2E]'
                          }`}
                        >
                          {cell.mentions}/{cell.trials}
                          <span className="ml-1 text-[13px] text-[#6B4B2E]">
                            ({pct}%)
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 text-right font-bold text-[#3A2415]">
                      {row.total.mentions}/{row.total.trials}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Questions in Category */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-serif-kr text-xl font-bold text-[#3A2415]">
            측정 질문 ({category.questionsTotal}문항)
          </h2>
          <a
            href="/questions"
            onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
            className="text-[13px] font-bold text-[#3A2415] underline underline-offset-4 hover:text-[#80603F]"
          >
            전체 질문 감사 로그 →
          </a>
        </div>

        <ul className="mt-4 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
          {category.questions.map((q) => {
            const qHref = buildQuestionPath(q.slug);
            return (
              <li
                key={q.slug}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {q.audit && (
                      <span className="rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-bold text-[#3A2415]">
                        실측 감사 완료
                      </span>
                    )}
                    {q.status === 'retired' && (
                      <span className="rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-bold text-[#6B4B2E]">
                        종료
                      </span>
                    )}
                  </div>
                  <a
                    href={qHref}
                    onClick={(e) => handleNavClick(e, qHref, onNavigate)}
                    className="mt-1 block text-sm font-bold text-[#3A2415] break-keep hover:text-[#80603F] hover:underline"
                  >
                    {q.text}
                  </a>
                  {q.audit && (
                    <p className="mt-1 text-[13px] text-[#6B4B2E] tabular-nums">
                      공식 결합 언급 {q.audit.officialRouteMentions}/{q.audit.totalResponses} ({q.audit.officialRouteRatePct}%) · 가격 언급 {q.audit.priceMentionRatePct}% · 인앱 경고 {q.audit.inAppWarningRatePct}%
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3 text-[13px]">
                  <a
                    href={qHref}
                    onClick={(e) => handleNavClick(e, qHref, onNavigate)}
                    className="font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                  >
                    상세 →
                  </a>
                  <a
                    href={genrankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#3A2415] hover:underline"
                  >
                    GenRank ↗
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Graph & Citations */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
            동반언급 연결
          </h2>
          <p className="mt-1 text-[13px] text-[#6B4B2E] tabular-nums">
            노드 {category.graph.nodes.length}개 · 연결 {category.graph.edges.length}건
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {category.graph.edges.slice(0, 10).map((edge, idx) => {
              const aNode = nodeById.get(edge.a);
              const bNode = nodeById.get(edge.b);
              const aBrand = aNode ? brandBySlug.get(aNode.slug) : undefined;
              const bBrand = bNode ? brandBySlug.get(bNode.slug) : undefined;
              return (
                <li
                  key={`${edge.a}-${edge.b}-${idx}`}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-2.5 text-[13px] text-[#3A2415] tabular-nums"
                >
                  {aBrand ? (
                    <a
                      href={buildBrandPath(aBrand.id)}
                      onClick={(e) =>
                        handleNavClick(e, buildBrandPath(aBrand.id), onNavigate)
                      }
                      className="tap-target inline-flex items-center px-1 font-bold hover:text-[#80603F] hover:underline"
                    >
                      {aBrand.name}
                    </a>
                  ) : (
                    <span className="font-semibold">{aNode?.name ?? edge.a}</span>
                  )}
                  <span className="mx-1 text-[#6B4B2E]">↔</span>
                  {bBrand ? (
                    <a
                      href={buildBrandPath(bBrand.id)}
                      onClick={(e) =>
                        handleNavClick(e, buildBrandPath(bBrand.id), onNavigate)
                      }
                      className="tap-target inline-flex items-center px-1 font-bold hover:text-[#80603F] hover:underline"
                    >
                      {bBrand.name}
                    </a>
                  ) : (
                    <span className="font-semibold">{bNode?.name ?? edge.b}</span>
                  )}
                  <span className="ml-1.5 text-[#6B4B2E]">({edge.answers}건)</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
            상위 인용 도메인
          </h2>
          <p className="mt-1 text-[13px] text-[#6B4B2E] tabular-nums">
            인용 출처 분석 대상 답변 {category.citations.answers}건
          </p>
          <ul className="mt-3 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
            {category.citations.domains.slice(0, 8).map((dom) => {
              const unofficial = isUnofficialDomain(dom.domain);
              return (
                <li
                  key={dom.domain}
                  className="flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] tabular-nums"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-bold text-[#3A2415]">
                      {dom.domain}
                    </span>
                    {unofficial && (
                      <span className="shrink-0 rounded bg-[#FBE6DC] px-1.5 py-0.5 text-[13px] font-bold text-[#A9311D]">
                        비공식 주의
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[#6B4B2E]">
                    {dom.responses}건
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
