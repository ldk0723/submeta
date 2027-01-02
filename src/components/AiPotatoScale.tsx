import { genrankCategoryUrl, genrankEntityUrl, type AiModelProfile } from '../engine/aiTax';
import type { SnapshotData } from '../engine/types';
import { buildBrandPath } from '../router';
import { MiniPotato } from './MiniPotato';
import { handleNavClick } from './navClick';

export interface AiPotatoScaleProps {
  profiles: AiModelProfile[];
  globalAudit: SnapshotData['globalAudit'];
  activeModelId: string | null;
  onSelectModelPotato: (profile: AiModelProfile) => void;
  onNavigate?: (href: string) => void;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export function AiPotatoScale({
  profiles,
  globalAudit,
  activeModelId,
  onSelectModelPotato,
  onNavigate,
}: AiPotatoScaleProps) {
  // 여섯 모델을 합친 결과를 맨 위에, 나머지는 더 많이 깎이는 순서로 둔다.
  const sorted = [...profiles].sort(
    (a, b) =>
      Number(b.id === 'consensus') - Number(a.id === 'consensus') ||
      b.annualAiTaxWithSwapKrw - a.annualAiTaxWithSwapKrw,
  );

  return (
    <section id="sec-ai-scale" aria-label="AI 모델별 비교" className="scroll-mt-20">
      <div className="max-w-[46em] space-y-2 text-base leading-relaxed break-keep">
        <p>
          AI마다 분야별 1위로 꼽은 구독 4개를 그대로 결제할 때와, 공식 할인과 더 싼 비슷한 구독을
          쓸 때를 비교했어요. 광고형처럼 낮은 요금제도 들어 있어요.
        </p>
        <p>
          앱스토어 결제가 더 비싸다고 알려준 답변은 {globalAudit.totalAuditedResponses}개 중{' '}
          {globalAudit.inAppWarningMentions}개예요.
          {globalAudit.unofficialCitationCount > 0 &&
            ` 공식 판매처가 아닌 계정 공유 사이트(${globalAudit.unofficialDomains.join(', ')})는 ${globalAudit.unofficialCitationCount}번 근거로 나왔어요.`}
        </p>
      </div>

      {sorted.length === 0 ? (
        <p className="mt-4 text-base">비교할 결과가 없어요. 위쪽 새로고침을 눌러 주세요.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#E6D6B8]">
          {sorted.map((profile) => {
            const isActive = activeModelId === profile.id;
            const savedKrw = profile.directTotalKrw - profile.afterSwapTotalKrw;
            return (
              <li key={profile.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
                <MiniPotato
                  peeledPct={(savedKrw / Math.max(1, profile.directTotalKrw)) * 100}
                  className="w-14 shrink-0 sm:w-20"
                />
                <div className="min-w-0 flex-1 basis-[15rem]">
                  <h4 className="text-base font-semibold">{profile.label}</h4>
                  <p className="text-[15px] tabular-nums">
                    월 <s className="text-[#80603F]">{won(profile.directTotalKrw)}</s>{' '}
                    <b className="font-jua text-xl font-normal">
                      {won(profile.afterSwapTotalKrw)}
                    </b>{' '}
                    <span className="inline-block">
                      1년이면 {won(profile.annualAiTaxWithSwapKrw)} 차이
                    </span>
                  </p>
                  <p className="text-[15px] text-[#6B4B2E] break-keep">
                    {profile.picks.map((pick, index) => (
                      <span key={pick.brandId}>
                        {index > 0 && ', '}
                        <a
                          href={buildBrandPath(pick.brandId)}
                          onClick={(e) =>
                            handleNavClick(e, buildBrandPath(pick.brandId), onNavigate)
                          }
                          className="hover:underline"
                        >
                          {pick.brandName}
                        </a>{' '}
                        <a
                          href={genrankEntityUrl(pick.genrankSlug)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${pick.brandName} GenRank 원문`}
                          className="text-sm underline decoration-[#CDB48F] underline-offset-2"
                        >
                          GenRank
                        </a>
                      </span>
                    ))}
                    {profile.iosTotalKrw > profile.directTotalKrw &&
                      `. 아이폰 앱 결제면 월 ${won(profile.iosTotalKrw)}`}
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectModelPotato(profile)}
                  className="chip"
                >
                  {isActive ? '깎는 중' : '이 조합 깎기'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-sm text-[#80603F] tabular-nums">
        금액은 감자 깎기가 계산했어요.{' '}
        <a
          href={genrankCategoryUrl('services-subscription')}
          target="_blank"
          rel="noreferrer"
          className="text-link"
        >
          GenRank 멤버십 순위
        </a>{' '}
        <a
          href="/questions"
          onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
          className="text-link ml-2"
        >
          질문별 답변 보기
        </a>
      </p>
    </section>
  );
}
