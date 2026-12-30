import type { MouseEvent } from 'react';
import { genrankCategoryUrl } from '../engine/aiTax';
import type { SnapshotData } from '../engine/types';

export interface NotFoundPageProps {
  pathname: string;
  snapshot: SnapshotData;
  onNavigate?: (href: string) => void;
}

const RECOVERY_LINKS = [
  { href: '/', label: '홈 · 구독 차액 계산기', desc: 'AI 1위 조합과 공식 최적가 비교' },
  { href: '/categories', label: '분야별 순위', desc: '5개 구독 분야 순위·모델 매트릭스' },
  { href: '/brands', label: '브랜드 도감', desc: '통신사별 공식 결합 최저가 비교' },
  { href: '/questions', label: '질문 감사 로그', desc: '실측 감사 응답과 비공식 인용 기록' },
] as const;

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

export function NotFoundPage({
  pathname,
  snapshot,
  onNavigate,
}: NotFoundPageProps) {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-6 sm:p-10">
      <p className="font-mono-label text-[11px] font-bold text-[#A9311D]">
        ERROR 404 · PAGE NOT FOUND
      </p>
      <h1 className="font-serif-kr mt-2 text-2xl font-bold tracking-tight text-[#191715] sm:text-3xl">
        요청하신 페이지를 찾을 수 없습니다
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[#59534B] break-keep">
        경로{' '}
        <code className="rounded border border-[#DCD5C9] bg-white px-1.5 py-0.5 font-mono text-xs text-[#191715]">
          {pathname}
        </code>
        에 해당하는 페이지가 없거나 주소가 변경되었습니다. 아래 주요 경로로 이동해
        주세요.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {RECOVERY_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={(e) => handleNavClick(e, link.href, onNavigate)}
            className="studio-card-hover rounded-xl border border-[#DCD5C9] bg-white p-4 hover:border-[#191715]"
          >
            <p className="text-sm font-extrabold text-[#191715]">{link.label}</p>
            <p className="mt-1 text-xs text-[#59534B]">{link.desc}</p>
          </a>
        ))}
      </div>

      <hr className="receipt-divider my-6" />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#59534B] tabular-nums">
        <span>
          측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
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
    </section>
  );
}
