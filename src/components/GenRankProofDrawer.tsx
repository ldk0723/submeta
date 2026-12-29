import { useEffect } from 'react';
import type { FlexibilityScore, SnapshotData } from '../engine/types';
import { FlexibilityAuditTab } from './FlexibilityAuditTab';

interface GenRankProofDrawerProps {
  open: boolean;
  onClose: () => void;
  snapshot: SnapshotData | null;
  flexibilityScores: FlexibilityScore[];
  selectedBrandIds: string[];
  onAddBrandToReceipt: (brandId: string) => void;
}

export function GenRankProofDrawer({
  open,
  onClose,
  snapshot,
  flexibilityScores,
  selectedBrandIds,
  onAddBrandToReceipt,
}: GenRankProofDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      id="genrank-proof-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="GenRank AI 데이터 검증 근거"
      className="fixed inset-0 z-[75] flex justify-end bg-[#1C1B19]/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-[min(920px,95vw)] flex-col bg-[#EFECE7] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCD5C9] bg-white px-5 py-4">
          <div>
            <p className="text-xs font-bold text-[#C43A24]">출처: GenRank.com</p>
            <h2 className="text-base font-extrabold text-[#1C1B19] sm:text-lg">
              AI {snapshot?.totalQuestions ?? 36}문항 검증 근거 서랍
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap-target cursor-pointer rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] px-4 py-2 text-xs font-bold text-[#1C1B19] transition hover:border-[#C43A24] hover:text-[#C43A24]"
          >
            닫기 ✕
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          <FlexibilityAuditTab
            snapshot={snapshot}
            flexibilityScores={flexibilityScores}
            selectedBrandIds={selectedBrandIds}
            onAddBrandToReceipt={onAddBrandToReceipt}
          />
        </div>
      </div>
    </div>
  );
}
