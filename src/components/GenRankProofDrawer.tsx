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
      className="fixed inset-0 z-[75] flex justify-end bg-[#0F172A]/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-[min(920px,95vw)] flex-col bg-[#F4F7FB] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCE4EE] bg-white px-5 py-4">
          <div>
            <p className="text-xs font-bold text-[#1D4ED8]">출처: GenRank.com</p>
            <h2 className="text-base font-extrabold text-[#0F172A] sm:text-lg">
              AI {snapshot?.totalQuestions ?? 36}문항 검증 근거 서랍
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap-target cursor-pointer rounded-xl border border-[#DCE4EE] bg-[#F8FAFC] px-4 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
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
