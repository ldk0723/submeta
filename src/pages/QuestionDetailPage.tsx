import { AnswerPotatoes } from '../components/AnswerPotatoes';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { genrankEntityUrl, genrankQuestionUrl } from '../engine/aiTax';
import type { CatalogLedger, FlexibilityScore, SnapshotData } from '../engine/types';
import { buildBrandPath, buildCategoryPath, buildQuestionPath } from '../router';

export interface QuestionDetailPageProps {
  slug: string;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  flexibilityScores: FlexibilityScore[];
  onNavigate?: (href: string) => void;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s+/gm, '')
    .trim();
}

export function QuestionDetailPage({
  slug,
  snapshot,
  catalog,
  flexibilityScores,
  onNavigate,
}: QuestionDetailPageProps) {
  const category = Object.values(snapshot.categories).find((cat) =>
    cat.questions.some((q) => q.slug === slug),
  );
  const question = category?.questions.find((q) => q.slug === slug);

  if (!category || !question) {
    return (
      <div className="pt-6 text-base">
        <p>이 질문의 정보를 찾지 못했어요.</p>
        <a
          href="/questions"
          onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
          className="text-link tap-target inline-flex items-center"
        >
          질문 모두 보기
        </a>
      </div>
    );
  }

  const categoryHref = buildCategoryPath(category.key);
  const scores = flexibilityScores
    .filter((s) => s.genrankCategoryKey === category.key)
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
    .slice(0, 6);
  const otherQuestions = category.questions.filter((q) => q.slug !== question.slug);
  const { audit } = question;

  return (
    <div className="space-y-10 sm:space-y-14">
      <PageHeader
        crumbs={[
          { label: 'AI 답변 확인', href: '/questions' },
          { label: category.nameKo, href: categoryHref },
        ]}
        here="질문"
        title={`“${question.text}”`}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        catalogCheckedAt={catalog.catalogCheckedAt}
        genrankHref={genrankQuestionUrl(question.slug)}
        onNavigate={onNavigate}
      >
        <p>
          GenRank가 여러 AI에게 {question.weeks_measured}주 동안 물은 질문이에요.
          {question.status === 'retired' && ' 지금은 더 묻지 않아요.'}
        </p>
      </PageHeader>

      <section className="section-rule text-base">
        {audit ? (
          <>
            <h2 className="font-serif-kr text-2xl break-keep">
              답변 {audit.totalResponses}개 중 {audit.officialRouteMentions}개가 공식 할인 상품을
              말했어요
            </h2>
            <div className="mt-4">
              <AnswerPotatoes
                total={audit.totalResponses}
                mentioned={audit.officialRouteMentions}
                className="w-10 sm:w-20"
              />
            </div>
            <p className="mt-2 text-[15px] text-[#6B4B2E]">
              껍질이 벗겨진 감자가 공식 할인을 알려준 답변이에요. 감자 깎기가 직접 셌어요.
            </p>
            <dl className="mt-5 max-w-[46em] divide-y divide-[#E6D6B8] border-y border-[#E6D6B8] tabular-nums">
              {[
                ['가격을 말한 답변', audit.priceMentions],
                ['앱스토어 결제가 더 비싸다고 알려준 답변', audit.inAppWarningMentions],
                ['공식 판매처가 아닌 사이트를 근거로 든 답변', audit.unofficialDomainHits],
              ].map(([label, count]) => (
                <div key={label} className="flex justify-between gap-4 py-3">
                  <dt className="break-keep">{label}</dt>
                  <dd className="shrink-0 font-semibold">{count}개</dd>
                </div>
              ))}
            </dl>
            {audit.sampleExcerpt && (
              <figure className="mt-6 max-w-[46em]">
                <figcaption className="font-semibold">AI는 이렇게 답했어요</figcaption>
                <blockquote className="mt-2 rounded-2xl bg-[#F1E2C3] px-5 py-4 leading-relaxed break-keep">
                  {stripMarkdown(audit.sampleExcerpt)}
                </blockquote>
              </figure>
            )}
          </>
        ) : (
          <>
            <h2 className="font-serif-kr text-2xl">순위를 낼 때 쓴 질문이에요</h2>
            <p className="mt-2 max-w-[46em] leading-relaxed break-keep">
              이 질문의 답변은 아직 하나씩 읽어 보지 않았어요. 답변 원문은{' '}
              <a
                href={genrankQuestionUrl(question.slug)}
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                GenRank 질문 화면
              </a>
              에서 볼 수 있어요.
            </p>
          </>
        )}
      </section>

      <section className="section-rule grid gap-x-14 gap-y-10 text-base lg:grid-cols-2">
        <div>
          <h2 className="font-serif-kr text-2xl">{category.nameKo}, 가장 싼 공식 가격</h2>
          <ol className="mt-2 divide-y divide-[#E6D6B8]">
            {scores.map((s) => (
              <li key={s.brandId} className="flex items-center gap-4 tabular-nums">
                <span className="w-9 shrink-0 text-[15px]">{s.rank ? `${s.rank}위` : '-'}</span>
                <span className="min-w-0 flex-1">
                  <a
                    href={buildBrandPath(s.brandId)}
                    onClick={(e) => handleNavClick(e, buildBrandPath(s.brandId), onNavigate)}
                    className="tap-target inline-flex items-center font-semibold hover:underline"
                  >
                    {s.brandName}
                  </a>{' '}
                  <a
                    href={genrankEntityUrl(s.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${s.brandName} GenRank 원문`}
                    className="text-link ml-1 text-sm"
                  >
                    GenRank
                  </a>
                </span>
                <span className="font-jua shrink-0 text-lg">
                  월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                </span>
              </li>
            ))}
          </ol>
          <a
            href={categoryHref}
            onClick={(e) => handleNavClick(e, categoryHref, onNavigate)}
            className="text-link tap-target mt-2 inline-flex items-center"
          >
            순위 모두 보기
          </a>
        </div>

        <div>
          <h2 className="font-serif-kr text-2xl">같은 분야의 다른 질문</h2>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {otherQuestions.map((q) => (
              <li key={q.slug}>
                <a
                  href={buildQuestionPath(q.slug)}
                  onClick={(e) => handleNavClick(e, buildQuestionPath(q.slug), onNavigate)}
                  className="tap-target flex items-center py-2 leading-snug break-keep hover:underline"
                >
                  {q.text}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
