import type { ReactNode } from 'react';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  type CrossDataDiscoverySet,
} from '../engine/aiTax';
import { buildBrandPath } from '../router';
import { handleNavClick } from './navClick';

export interface CrossDataDiscoveriesProps {
  discoveries: CrossDataDiscoverySet;
  onApplyPair?: (brandIds: string[]) => void;
  onNavigate?: (href: string) => void;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export function CrossDataDiscoveries({
  discoveries,
  onApplyPair,
  onNavigate,
}: CrossDataDiscoveriesProps) {
  const { coMentionBundleCliffs, rankPriceInversions, citationBlindSpot } = discoveries;
  const maxKrw = Math.max(1, ...rankPriceInversions.map((item) => item.priceAKrw));

  const brandLink = (brandId: string, name: ReactNode) => (
    <a
      href={buildBrandPath(brandId)}
      onClick={(e) => handleNavClick(e, buildBrandPath(brandId), onNavigate)}
      className="hover:underline"
    >
      {name}
    </a>
  );
  const sourceLink = (slug: string, name: string) => (
    <a
      href={genrankEntityUrl(slug)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${name} GenRank 원문`}
      className="text-link whitespace-nowrap"
    >
      GenRank 원문
    </a>
  );

  return (
    <section aria-label="순위와 요금을 맞대 보니" className="text-base leading-relaxed">
      <div className="grid gap-x-14 gap-y-9 lg:grid-cols-2">
        <div>
          <h4 className="font-serif-kr text-lg break-keep">
            AI가 자주 같이 추천한 두 구독, 묶어서 내면 이만큼 싸요
          </h4>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {coMentionBundleCliffs.map((pair) => (
              <li
                key={`${pair.brandAId}-${pair.brandBId}`}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <div className="min-w-0 break-keep">
                  <p className="font-semibold">
                    {brandLink(pair.brandAId, pair.brandAName)} +{' '}
                    {brandLink(pair.brandBId, pair.brandBName)}{' '}
                    <span className="ml-1 inline-block rounded-full bg-[#C9F24B] px-2.5 text-sm tabular-nums">
                      -{pair.savingsPct}%
                    </span>
                  </p>
                  <p className="text-[15px] tabular-nums">
                    월 <s className="text-[#80603F]">{won(pair.directPairKrw)}</s>{' '}
                    <b>{won(pair.optimalPairKrw)}</b>
                    {pair.lowerTiers && ` (${pair.lowerTiers})`}
                  </p>
                  <p className="text-sm text-[#6B4B2E] tabular-nums">
                    답변 {pair.coMentions}개에 같이 나왔어요.{' '}
                    {sourceLink(pair.brandASlug, pair.brandAName)}
                  </p>
                </div>
                {onApplyPair && (
                  <button
                    type="button"
                    onClick={() => onApplyPair([pair.brandAId, pair.brandBId])}
                    className="chip"
                  >
                    이 둘로 계산
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-serif-kr text-lg break-keep">
            똑같이 AI 3위 안인데, 내는 돈은 몇 배 차이 나요
          </h4>
          <ul className="mt-2 space-y-5 pt-3">
            {rankPriceInversions.map((item) => {
              const isSame = item.brandAId === item.brandBId;
              const bars = [
                { id: item.brandAId, name: item.brandAName, how: item.brandALabel, krw: item.priceAKrw },
                { id: item.brandBId, name: item.brandBName, how: item.brandBLabel, krw: item.priceBKrw },
              ];
              return (
                <li key={item.id}>
                  <p className="flex flex-wrap justify-between gap-x-3 font-semibold break-keep">
                    <span>
                      {brandLink(item.brandAId, item.brandAName)}
                      {isSame ? ', 결제하는 곳에 따라' : <> 대신 {brandLink(item.brandBId, item.brandBName)}</>}
                    </span>
                    <span className="tabular-nums">{item.ratio}배 차이</span>
                  </p>
                  {bars.map((bar, index) => (
                    <p key={bar.how} className="mt-1.5 text-[15px] tabular-nums">
                      <span
                        aria-hidden="true"
                        className={`mb-0.5 block h-3 rounded-full ${index === 0 ? 'bg-[#8A5A33]' : 'bg-[#EDCB71]'}`}
                        style={{ width: `${(bar.krw / maxKrw) * 100}%` }}
                      />
                      {!isSame && `${bar.name} `}
                      {bar.how} 월 {won(bar.krw)}
                    </p>
                  ))}
                  <p className="mt-0.5 text-sm">{sourceLink(item.brandASlug, item.brandAName)}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="mt-9 max-w-[46em] break-keep">
        <h4 className="font-serif-kr text-lg">멤버십을 콕 집어 묻지 않으면 할인을 잘 안 알려줘요</h4>
        <p className="mt-2">
          영상, 음악, 독서, AI를 물은 답변 {citationBlindSpot.nonMembershipTotalResponses}개 중 공식
          할인 상품을 말한 건 {citationBlindSpot.nonMembershipOfficialMentions}개(
          {citationBlindSpot.nonMembershipOfficialRatePct}%)예요.
          {citationBlindSpot.hubInMembershipTop25 === 0 &&
            ' T우주나 유독 같은 통신사 구독 상품은 GenRank 멤버십 순위 25위 안에 하나도 없어요.'}
          {citationBlindSpot.unofficialCitationCount > 0 &&
            ` 반면 공식 판매처가 아닌 ${citationBlindSpot.unofficialDomains.join(', ')}는 답변 ${citationBlindSpot.unofficialCitationCount}개에 근거로 나왔어요.`}
        </p>
      </div>

      <p className="mt-4 text-sm text-[#80603F] tabular-nums">
        금액은 알뜰폰을 쓰고 광고 있는 요금제도 괜찮을 때, 감자 깎기가 계산한 값이에요.{' '}
        <a
          href={genrankCategoryUrl('services-subscription')}
          target="_blank"
          rel="noreferrer"
          className="text-link"
        >
          GenRank 멤버십 순위
        </a>
        {citationBlindSpot.sampleQuestionSlug && (
          <a
            href={genrankQuestionUrl(citationBlindSpot.sampleQuestionSlug)}
            target="_blank"
            rel="noreferrer"
            className="text-link ml-3"
          >
            GenRank 질문 예시
          </a>
        )}
      </p>
    </section>
  );
}
