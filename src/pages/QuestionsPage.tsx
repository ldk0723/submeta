import { useMemo, useState } from 'react';
import { AnswerPotatoes } from '../components/AnswerPotatoes';
import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { GENRANK_BASE_URL, genrankCategoryUrl, genrankQuestionUrl } from '../engine/aiTax';
import type { GenRankCategoryKey, SnapshotData } from '../engine/types';
import { buildCategoryPath, buildQuestionPath } from '../router';

export interface QuestionsPageProps {
  snapshot: SnapshotData;
  onNavigate?: (href: string) => void;
}

const ORDERED_CATEGORY_KEYS: readonly GenRankCategoryKey[] = [
  'software-ai-assistants',
  'software-entertainment-videostreaming',
  'software-entertainment-musicstreaming',
  'content-online',
  'services-subscription',
];

export function QuestionsPage({ snapshot, onNavigate }: QuestionsPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GenRankCategoryKey>('all');
  const [auditedOnly, setAuditedOnly] = useState(false);
  const categories = ORDERED_CATEGORY_KEYS.map((key) => snapshot.categories[key]).filter(Boolean);

  const groups = useMemo(
    () =>
      ORDERED_CATEGORY_KEYS.filter((key) => selectedCategory === 'all' || key === selectedCategory)
        .map((key) => snapshot.categories[key])
        .filter(Boolean)
        .map((cat) => ({
          key: cat.key,
          nameKo: cat.nameKo,
          questions: cat.questions
            .filter((q) => !auditedOnly || q.audit)
            .sort((a, b) => Number(Boolean(b.audit)) - Number(Boolean(a.audit))),
        }))
        .filter((group) => group.questions.length > 0),
    [snapshot, selectedCategory, auditedOnly],
  );

  const audit = snapshot.globalAudit;
  const facts = [
    { label: '공식 할인 상품을 알려준 답변', count: audit.officialRouteMentions },
    { label: '가격을 말한 답변', count: audit.priceMentions },
    { label: '앱스토어 결제가 더 비싸다고 알려준 답변', count: audit.inAppWarningMentions },
  ];

  return (
    <div className="space-y-9">
      <PageHeader
        here="AI 답변 확인"
        title={`AI 답변 ${audit.totalAuditedResponses}개 중 ${audit.totalAuditedResponses - audit.officialRouteMentions}개는 공식 할인을 빠뜨렸어요`}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        genrankHref={GENRANK_BASE_URL}
        art={<MiniPotato peeledPct={audit.officialRouteRatePct} />}
        onNavigate={onNavigate}
      >
        <p>
          GenRank가 AI에게 물은 질문은 {snapshot.totalQuestions}개예요. 그중 분야별 대표 질문의
          답변을 감자 깎기가 직접 읽고 센 결과예요.
        </p>
      </PageHeader>

      <dl className="divide-y divide-[#E6D6B8] border-y border-[#CDB48F] text-base">
        {facts.map((fact) => (
          <div key={fact.label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="break-keep">{fact.label}</dt>
            <dd className="font-jua shrink-0 text-xl tabular-nums">
              {audit.totalAuditedResponses}개 중 {fact.count}개
            </dd>
          </div>
        ))}
        {audit.unofficialCitationCount > 0 && (
          <div className="flex items-baseline justify-between gap-4 py-3 text-[#A9311D]">
            <dt className="break-keep">
              공식 판매처가 아닌 사이트({audit.unofficialDomains.slice(0, 2).join(', ')})를 근거로 든
              답변
            </dt>
            <dd className="font-jua shrink-0 text-xl tabular-nums">
              {audit.unofficialCitationCount}개
            </dd>
          </div>
        )}
      </dl>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="분야 고르기">
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className="chip"
          >
            전체
          </button>
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              aria-pressed={selectedCategory === cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className="chip"
            >
              {cat.nameKo}
            </button>
          ))}
        </div>
        <label className="tap-target inline-flex cursor-pointer items-center gap-2 text-base">
          <input
            type="checkbox"
            checked={auditedOnly}
            onChange={(e) => setAuditedOnly(e.target.checked)}
            className="h-5 w-5 accent-[#3A2415]"
          />
          답변까지 읽은 질문만 보기
        </label>
      </div>

      {groups.length === 0 && (
        <p className="text-base">여기에 맞는 질문이 없어요. 분야를 전체로 바꿔 보세요.</p>
      )}
      {groups.map((group) => (
        <section key={group.key} className="section-rule text-base">
          <h2 className="font-serif-kr text-2xl">
            <a
              href={buildCategoryPath(group.key)}
              onClick={(e) => handleNavClick(e, buildCategoryPath(group.key), onNavigate)}
              className="hover:underline hover:underline-offset-4"
            >
              {group.nameKo}
            </a>
          </h2>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {group.questions.map((q) => {
              const href = buildQuestionPath(q.slug);
              return (
                <li
                  key={q.slug}
                  className="flex flex-col gap-x-6 gap-y-1.5 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 break-keep">
                    <a
                      href={href}
                      onClick={(e) => handleNavClick(e, href, onNavigate)}
                      className="leading-snug hover:underline"
                    >
                      {q.text}
                    </a>
                    <span className="block text-sm text-[#6B4B2E] tabular-nums">
                      {q.status === 'retired'
                        ? `지금은 묻지 않는 질문 (${q.weeks_measured}주 동안 물음)`
                        : `${q.weeks_measured}주째 묻는 질문`}
                    </span>
                  </div>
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
          <a
            href={genrankCategoryUrl(group.key)}
            target="_blank"
            rel="noreferrer"
            className="text-link tap-target inline-flex items-center"
          >
            GenRank에서 {group.nameKo} 순위 보기
          </a>
        </section>
      ))}
    </div>
  );
}
