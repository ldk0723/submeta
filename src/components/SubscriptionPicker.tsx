import { useState } from 'react';
import {
  BRANDS,
  CARRIER_LABELS,
  CATEGORY_META,
} from '../engine/catalog';
import type {
  Carrier,
  FlexibilityScore,
  UiCategory,
  UserConstraints,
} from '../engine/types';

interface SubscriptionPickerProps {
  selectedBrandIds: string[];
  onToggleBrand: (brandId: string) => void;
  constraints: UserConstraints;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  flexMap: Map<string, FlexibilityScore>;
}

const FILTER_TABS: Array<{ key: 'all' | UiCategory; label: string }> = [
  { key: 'all', label: '전체' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '영상·음악' },
  { key: 'reading', label: '독서' },
  { key: 'ai', label: 'AI' },
  { key: 'membership', label: '멤버십' },
];

const GRADE_STYLES: Record<string, string> = {
  S: 'bg-[var(--save-emerald-soft)] text-[var(--save-emerald)] border-[#A5D1BE]',
  A: 'bg-[#EBF4F8] text-[#14536E] border-[#B4D4E0]',
  B: 'bg-[#F3EFE6] text-[#59534B] border-[#D7CEC0]',
  C: 'bg-[var(--warn-amber-soft)] text-[var(--warn-amber)] border-[#E5C18A]',
  D: 'bg-[var(--stamp-red-soft)] text-[var(--stamp-red)] border-[#E5B0A8]',
};

const CARRIERS: Carrier[] = ['MVNO', 'SKT', 'KT', 'LGU'];

export function SubscriptionPicker({
  selectedBrandIds,
  onToggleBrand,
  constraints,
  onUpdateConstraints,
  flexMap,
}: SubscriptionPickerProps) {
  const [filter, setFilter] = useState<'all' | UiCategory>('all');
  const selectedSet = new Set(selectedBrandIds);

  const visibleBrands =
    filter === 'all'
      ? BRANDS
      : BRANDS.filter((b) => b.uiCategory === filter);

  const toggleOwned = (id: string) => {
    const exists = constraints.ownedMemberships.includes(id);
    onUpdateConstraints({
      ownedMemberships: exists
        ? constraints.ownedMemberships.filter((m) => m !== id)
        : [...constraints.ownedMemberships, id],
    });
  };

  return (
    <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
            ① 내 구독 고르기
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            선택 즉시 오른쪽 영수증이 갱신됩니다 · 현재 {selectedBrandIds.length}종 선택
          </p>
        </div>
        {filter !== 'all' && (
          <a
            href={CATEGORY_META[filter].genrankUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-[var(--save-emerald)] underline"
          >
            GenRank 순위 근거 ↗
          </a>
        )}
      </div>

      <div
        role="tablist"
        aria-label="구독 카테고리 필터"
        className="mt-3 flex flex-wrap gap-1.5"
      >
        {FILTER_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={filter === t.key}
            onClick={() => setFilter(t.key)}
            className={`tap-target cursor-pointer rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${
              filter === t.key
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[#F7F3EC]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-paper)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {visibleBrands.map((brand) => {
          const checked = selectedSet.has(brand.id);
          const flex = flexMap.get(brand.id);
          const grade = flex?.grade ?? 'B';
          return (
            <button
              key={brand.id}
              type="button"
              onClick={() => onToggleBrand(brand.id)}
              aria-pressed={checked}
              className={`tap-target flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                checked
                  ? 'border-[var(--ink-primary)] bg-[var(--bg-paper)] shadow-[inset_0_0_0_1px_var(--ink-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[#9E9486]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[11px] font-bold ${
                      checked
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[#F7F3EC]'
                        : 'border-[#9E9486] bg-white text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <span className="truncate text-sm font-bold text-[var(--ink-primary)]">
                    {brand.name}
                  </span>
                  {flex?.rank && (
                    <span className="shrink-0 text-xs font-semibold text-[var(--ink-secondary)] tabular-nums">
                      #{flex.rank}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 pl-5 text-[11px] text-[var(--ink-secondary)]">
                  {brand.tierLabel}
                </div>
              </div>
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  GRADE_STYLES[grade]
                }`}
                title="구독 유연성 등급"
              >
                {grade}
              </span>
            </button>
          );
        })}
      </div>

      <hr className="receipt-divider my-5" />

      <div>
        <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
          내 입맛 조건 (변경 즉시 재계산)
        </h3>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--ink-secondary)]">
            통신사
          </span>
          {CARRIERS.map((c) => {
            const active = constraints.carrier === c;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onUpdateConstraints({
                    carrier: c,
                    uplusVip: c === 'LGU' ? constraints.uplusVip : false,
                  })
                }
                className={`tap-target cursor-pointer rounded-md border px-3 py-1.5 text-sm font-semibold ${
                  active
                    ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[#F7F3EC]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-paper)] text-[var(--ink-primary)]'
                }`}
              >
                {CARRIER_LABELS[c]}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={constraints.allowAds}
              onChange={(e) =>
                onUpdateConstraints({ allowAds: e.target.checked })
              }
              className="h-4 w-4 accent-[#191715]"
            />
            광고형 허용
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={constraints.allowContract}
              onChange={(e) =>
                onUpdateConstraints({ allowContract: e.target.checked })
              }
              className="h-4 w-4 accent-[#191715]"
            />
            12개월 약정 허용
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={constraints.allowAnnual}
              onChange={(e) =>
                onUpdateConstraints({ allowAnnual: e.target.checked })
              }
              className="h-4 w-4 accent-[#191715]"
            />
            연간 결제 허용
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={constraints.isStudent}
              onChange={(e) =>
                onUpdateConstraints({ isStudent: e.target.checked })
              }
              className="h-4 w-4 accent-[#191715]"
            />
            대학생 인증
          </label>
          {constraints.carrier === 'LGU' && (
            <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--stamp-red)] bg-[var(--stamp-red-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--stamp-red)]">
              <input
                type="checkbox"
                checked={Boolean(constraints.uplusVip)}
                onChange={(e) =>
                  onUpdateConstraints({ uplusVip: e.target.checked })
                }
                className="h-4 w-4 accent-[#C43A24]"
              />
              U+ VIP콕(-4,000원)
            </label>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--ink-secondary)]">
            이미 쓰는 멤버십
          </span>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={constraints.ownedMemberships.includes('naver-membership')}
              onChange={() => toggleOwned('naver-membership')}
              className="h-4 w-4 accent-[#191715]"
            />
            네이버 멤버십
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-sm font-medium">
            <input
              type="checkbox"
              checked={constraints.ownedMemberships.includes('coupang-wow')}
              onChange={() => toggleOwned('coupang-wow')}
              className="h-4 w-4 accent-[#191715]"
            />
            쿠팡 와우
          </label>
        </div>
      </div>
    </section>
  );
}
