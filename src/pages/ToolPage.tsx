import type { ReactNode } from 'react';
import { BudgetRoom } from '../components/BudgetRoom';
import { HiddenBenefitsRoom } from '../components/HiddenBenefitsRoom';
import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { SplitRoom } from '../components/SplitRoom';
import { GENRANK_BASE_URL } from '../engine/aiTax';
import type { AiPlans, CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildToolPath, type ToolKey } from '../router';

export interface ToolPageProps {
  tool: ToolKey;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  selectedBrandIds: string[];
  constraints: UserConstraints;
  ownedCardIds: string[];
  onApplyBudgetCombo: (brandIds: string[], aiPlans?: AiPlans) => void;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  onToggleOwnedCard: (cardId: string) => void;
  onAddBrandAndGoHome: (brandId: string) => void;
  onNotify: (msg: string) => void;
  onNavigate?: (href: string) => void;
}

const TOOL_META: Record<
  ToolKey,
  { label: string; title: string; description: string; art: ReactNode }
> = {
  budget: {
    label: '예산 맞추기',
    title: '한 달 예산 안에서 고르기',
    description: '예산을 정하면 AI가 많이 추천한 구독 중에서 그 안에 들어오는 조합을 찾아요.',
    art: <MiniPotato peeledPct={100} face />,
  },
  benefits: {
    label: '숨은 혜택',
    title: '내가 이미 받을 수 있는 할인 찾기',
    description: '쓰는 통신사와 멤버십을 고르면, 아직 담지 않은 구독 중 싸지는 것을 보여 줘요.',
    art: <MiniPotato peeledPct={35} />,
  },
  split: {
    label: '나눠 내기',
    title: '가족과 나눠 내면 한 사람 몫은?',
    description: '공식으로 함께 볼 수 있는 구독만 나누고, 혼자 쓰는 구독은 나누지 않아요.',
    art: (
      <div className="flex">
        <MiniPotato className="w-1/2" />
        <MiniPotato peeledPct={100} className="w-1/2" />
      </div>
    ),
  },
};

const TOOL_ORDER: readonly ToolKey[] = ['budget', 'benefits', 'split'];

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
    <div className="space-y-8">
      <div>
        <PageHeader
          here={meta.label}
          title={meta.title}
          weekStart={snapshot.weekStart}
          methodologyVersion={snapshot.methodologyVersion}
          catalogCheckedAt={catalog.catalogCheckedAt}
          genrankHref={GENRANK_BASE_URL}
          art={meta.art}
          onNavigate={onNavigate}
        >
          <p>{meta.description}</p>
        </PageHeader>
        <nav aria-label="다른 계산 도구" className="mt-5 flex flex-wrap gap-2">
          {TOOL_ORDER.map((key) => {
            const href = buildToolPath(key);
            return (
              <a
                key={key}
                href={href}
                aria-current={key === tool ? 'page' : undefined}
                onClick={(e) => handleNavClick(e, href, onNavigate)}
                className="chip"
              >
                {TOOL_META[key].label}
              </a>
            );
          })}
        </nav>
      </div>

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

      <p className="section-rule text-base break-keep">
        고른 구독을 영수증으로 저장하거나 친구에게 보내려면{' '}
        <a href="/" onClick={(e) => handleNavClick(e, '/', onNavigate)} className="text-link">
          내 구독료 계산하기
        </a>
        로 가세요.
      </p>
    </div>
  );
}
