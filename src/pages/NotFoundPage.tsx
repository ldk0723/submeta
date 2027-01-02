import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { GENRANK_BASE_URL } from '../engine/aiTax';
import type { SnapshotData } from '../engine/types';

export interface NotFoundPageProps {
  pathname: string;
  snapshot: SnapshotData;
  onNavigate?: (href: string) => void;
}

const RECOVERY_LINKS = [
  { href: '/', label: '내 구독료 계산하기' },
  { href: '/categories', label: '분야별 AI 추천 순위' },
  { href: '/brands', label: '구독별 가장 싼 공식 가격' },
  { href: '/questions', label: 'AI 답변이 빠뜨린 할인' },
] as const;

export function NotFoundPage({ pathname, snapshot, onNavigate }: NotFoundPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        here="없는 화면"
        title="이 자리에는 감자가 없어요"
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        genrankHref={GENRANK_BASE_URL}
        art={<MiniPotato />}
        onNavigate={onNavigate}
      >
        <p>
          <span className="break-all">{pathname}</span> 주소에는 화면이 없어요. 주소가 바뀌었거나
          잘못 적혔을 수 있어요.
        </p>
      </PageHeader>
      <ul className="divide-y divide-[#E6D6B8] border-y border-[#CDB48F] text-base">
        {RECOVERY_LINKS.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href, onNavigate)}
              className="flex min-h-14 items-center font-semibold hover:underline"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
