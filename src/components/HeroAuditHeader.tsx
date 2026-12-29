import { PRESETS } from '../engine/catalog';
import type { PresetDef, SnapshotData } from '../engine/types';

interface HeroAuditHeaderProps {
  snapshot: SnapshotData | null;
  fxRate: number;
  sourceLabel: string;
  activeTab: 'receipt' | 'audit';
  onTabChange: (tab: 'receipt' | 'audit') => void;
  activePresetId: string | null;
  onApplyPreset: (preset: PresetDef) => void;
  onReset: () => void;
  rankChangeNotice: string | null;
  onDismissNotice: () => void;
}

export function HeroAuditHeader({
  snapshot,
  fxRate,
  sourceLabel,
  activeTab,
  onTabChange,
  activePresetId,
  onApplyPreset,
  onReset,
  rankChangeNotice,
  onDismissNotice,
}: HeroAuditHeaderProps) {
  const audit = snapshot?.globalAudit;
  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodVer = snapshot?.methodologyVersion ?? '7.3';
  const totalQuestions = snapshot?.totalQuestions ?? 30;

  return (
    <header className="w-full border-b border-[var(--border-subtle)] bg-[var(--bg-card)]">
      <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded border border-[var(--ink-primary)] bg-[var(--ink-primary)] px-2.5 py-0.5 text-xs font-bold tracking-wide text-[#F7F3EC]">
                구독메타
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
                <span
                  className="inline-block h-2 w-2 rounded-full bg-[var(--save-emerald)]"
                  aria-hidden="true"
                />
                출처: GenRank.com · {weekStart} · v{methodVer} ({sourceLabel})
              </span>
              <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
                환율 1$ ≈ {Math.round(fxRate).toLocaleString('ko-KR')}원
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              AI가 추천한 구독, 내 입맛대로 쪼개고 묶기
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-secondary)] sm:text-base">
              월 구독료 3만 원 이상 쓰는 1인가구·알뜰폰 이용자가 결제 직전 1분 안에 찾는 공식 절약 경유지
            </p>
          </div>

          <nav
            aria-label="주요 화면 전환"
            className="flex shrink-0 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-1"
          >
            <button
              type="button"
              onClick={() => onTabChange('receipt')}
              aria-pressed={activeTab === 'receipt'}
              className={`tap-target cursor-pointer rounded-md px-4 py-2 text-sm font-bold transition-colors ${
                activeTab === 'receipt'
                  ? 'bg-[var(--ink-primary)] text-[#F7F3EC]'
                  : 'text-[var(--ink-primary)] hover:bg-[#E7E0D3]'
              }`}
            >
              절약 영수증
            </button>
            <button
              type="button"
              onClick={() => onTabChange('audit')}
              aria-pressed={activeTab === 'audit'}
              className={`tap-target cursor-pointer rounded-md px-4 py-2 text-sm font-bold transition-colors ${
                activeTab === 'audit'
                  ? 'bg-[var(--ink-primary)] text-[#F7F3EC]'
                  : 'text-[var(--ink-primary)] hover:bg-[#E7E0D3]'
              }`}
            >
              AI {totalQuestions}문항 사각지대
            </button>
          </nav>
        </div>

        {rankChangeNotice && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E5B887] bg-[var(--warn-amber-soft)] px-3.5 py-2 text-sm text-[var(--warn-amber)]"
          >
            <span>{rankChangeNotice}</span>
            <button
              type="button"
              onClick={onDismissNotice}
              className="cursor-pointer text-xs font-bold underline"
            >
              닫기
            </button>
          </div>
        )}

        <section
          aria-label="AI 추천 사각지대 실측 요약"
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3.5">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">
              AI 6곳 답변 사각지대 ({audit?.totalAuditedResponses ?? 0}건 감사)
            </div>
            <div className="mt-1 flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-extrabold text-[var(--stamp-red)]">
                {audit?.officialRouteRatePct ?? 0}%
              </span>
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                공식 결합 언급률 · 인앱 경고 {audit?.inAppWarningRatePct ?? 0}%
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3.5">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">
              멤버십 TOP 25 내 공식 허브 진입
            </div>
            <div className="mt-1 flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-extrabold text-[var(--ink-primary)]">
                {audit?.hubInMembershipTop25 ?? 0}건
              </span>
              <a
                href="https://www.genrank.com/ko-kr/c/services-subscription"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-[var(--save-emerald)] underline"
              >
                유독·T우주·KT구독 누락 ↗
              </a>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3.5">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">
              비공식 계정공유 인용 검출
            </div>
            <div className="mt-1 flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-extrabold text-[var(--ink-primary)]">
                {audit?.unofficialCitationCount ?? 0}건
              </span>
              <span className="truncate text-xs font-medium text-[var(--ink-secondary)]">
                {audit?.unofficialDomains?.length
                  ? `${audit.unofficialDomains.join(', ')} 감지`
                  : '공식 경유로 안전 절약'}
              </span>
            </div>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold text-[var(--ink-secondary)]">
            빠른 프리셋
          </span>
          {PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-[var(--stamp-red)] bg-[var(--stamp-red-soft)] text-[var(--stamp-red)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]'
                }`}
              >
                {active ? '✓ ' : ''}
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onReset}
            className="tap-target cursor-pointer rounded-full border border-transparent px-3 py-1.5 text-sm font-medium text-[var(--ink-secondary)] underline hover:text-[var(--ink-primary)]"
          >
            초기화
          </button>
        </div>
      </div>
    </header>
  );
}
