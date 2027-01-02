import type { MouseEvent } from 'react';
import { BudgetRoom } from '../components/BudgetRoom';
import { HiddenBenefitsRoom } from '../components/HiddenBenefitsRoom';
import { SplitRoom } from '../components/SplitRoom';
import { genrankCategoryUrl } from '../engine/aiTax';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildToolPath, type ToolKey } from '../router';

export interface ToolPageProps {
  tool: ToolKey;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  selectedBrandIds: string[];
  constraints: UserConstraints;
  ownedCardIds: string[];
  onApplyBudgetCombo: (brandIds: string[]) => void;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  onToggleOwnedCard: (cardId: string) => void;
  onAddBrandAndGoHome: (brandId: string) => void;
  onNotify: (msg: string) => void;
  onNavigate?: (href: string) => void;
}

const TOOL_META: Record<
  ToolKey,
  { label: string; title: string; description: string }
> = {
  budget: {
    label: '예산 설계',
    title: '월 예산 맞춤 설계',
    description: '설정한 월 예산 안에서 모델 지지도가 높은 공식 구독 조합을 찾습니다.',
  },
  benefits: {
    label: '숨은 혜택',
    title: '숨은 혜택 찾기',
    description: '통신사·멤버십·대학생 조건으로 즉시 절감되는 미선택 구독을 정리합니다.',
  },
  split: {
    label: '공동·분담',
    title: '공식 공동·분담 정산',
    description: '동일 가구 동시접속 상한과 1인 전용 제한을 기준으로 1인 실부담액을 계산합니다.',
  },
};

const TOOL_ORDER: readonly ToolKey[] = ['budget', 'benefits', 'split'];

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

export function ToolPage({
  tool,
  snapshot,
  catalog,
  selectedBrandIds,
  constraints,
  ownedCardIds,
  onApplyBudgetCombo,
  onUpdateConstraints,
  onToggleOwnedCard,
  onAddBrandAndGoHome,
  onNotify,
  onNavigate,
}: ToolPageProps) {
  const meta = TOOL_META[tool];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 sm:p-7">
        <nav aria-label="현재 위치" className="text-xs text-[#59534B]">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', onNavigate)}
            className="font-semibold hover:text-[#191715] hover:underline"
          >
            홈
          </a>
          <span className="mx-1.5">/</span>
          <span className="font-bold text-[#191715]">{meta.label}</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
              GAMJA PEEL TOOLKIT
            </p>
            <h1 className="font-serif-kr mt-1 text-2xl font-bold tracking-tight text-[#191715] sm:text-3xl">
              {meta.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#59534B] break-keep">
              {meta.description}
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 text-xs sm:items-end tabular-nums">
            <span className="font-semibold text-[#191715]">
              측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
            </span>
            <span className="text-[#59534B]">
              요금 확인일: {catalog.catalogCheckedAt}
            </span>
            <a
              href={genrankCategoryUrl('software-ai-assistants')}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#146B4A] underline underline-offset-2"
            >
              GenRank 원본 순위 보기 ↗
            </a>
          </div>
        </div>

        <nav
          aria-label="도구 전환"
          className="mt-4 flex min-w-0 max-w-full flex-nowrap gap-2 overflow-x-auto no-scrollbar border-t border-[#DCD5C9] pt-4"
        >
          {TOOL_ORDER.map((key) => {
            const active = key === tool;
            const href = buildToolPath(key);
            return (
              <a
                key={key}
                href={href}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => handleNavClick(e, href, onNavigate)}
                className={`tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[#191715] bg-[#191715] text-[#F7F3EC]'
                    : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715] hover:text-[#191715]'
                }`}
              >
                {TOOL_META[key].label}
              </a>
            );
          })}
        </nav>
      </section>

      {tool === 'budget' && (
        <BudgetRoom
          constraints={constraints}
          snapshot={snapshot}
          catalog={catalog}
          onApplyCombo={onApplyBudgetCombo}
          onNavigate={onNavigate}
        />
      )}

      {tool === 'benefits' && (
        <HiddenBenefitsRoom
          selectedBrandIds={selectedBrandIds}
          constraints={constraints}
          ownedCardIds={ownedCardIds}
          catalog={catalog}
          onUpdateConstraints={onUpdateConstraints}
          onToggleOwnedCard={onToggleOwnedCard}
          onAddBrand={onAddBrandAndGoHome}
          onNavigate={onNavigate}
        />
      )}

      {tool === 'split' && (
        <SplitRoom
          selectedBrandIds={selectedBrandIds}
          constraints={constraints}
          snapshot={snapshot}
          catalog={catalog}
          onNotify={onNotify}
          onNavigate={onNavigate}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] px-5 py-3.5 text-xs">
        <span className="text-[#59534B] break-keep">
          선택한 조합을 영수증으로 저장하거나 공유 링크로 보내려면 홈 계산기를 이용하세요.
        </span>
        <div className="flex flex-nowrap items-center gap-3 whitespace-nowrap">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', onNavigate)}
            className="shrink-0 whitespace-nowrap font-bold text-[#191715] underline underline-offset-4 hover:text-[#A9311D]"
          >
            홈 계산기로 이동 →
          </a>
          <a
            href="/categories"
            onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
            className="shrink-0 whitespace-nowrap font-bold text-[#146B4A] underline underline-offset-4"
          >
            분야별 순위 →
          </a>
        </div>
      </div>
    </div>
  );
}
