import type { OptimizeResult } from '../engine/types';
import { buildBrandPath } from '../router';
import { FoldSection } from './FoldSection';
import { handleNavClick } from './navClick';

export interface SwitchStepsProps {
  result: OptimizeResult;
  checkedSteps: Record<string, boolean>;
  onToggleStep: (stepKey: string) => void;
  detectedIosBrandIds: string[];
  onToggleIosBrand: (brandId: string) => void;
  onNavigate?: (href: string) => void;
}

/** 영수증대로 바꾸는 순서와, 영수증 금액에는 넣지 않은 추가 절약법 */
export function SwitchSteps({
  result,
  checkedSteps,
  onToggleStep,
  detectedIosBrandIds,
  onToggleIosBrand,
  onNavigate,
}: SwitchStepsProps) {
  const stepKey = (step: OptimizeResult['steps'][number]) => `${step.kind}-${step.label}`;
  const doneCount = result.steps.filter((step) => checkedSteps[stepKey(step)]).length;
  const { iosWarnings, mvnoTips, advisoryCards } = result;
  const hasTips = iosWarnings.length + mvnoTips.length + advisoryCards.length > 0;

  return (
    <>
      {result.steps.length > 0 && (
        <section id="sec-steps" className="section-rule scroll-mt-32 lg:scroll-mt-20">
          <FoldSection
            title="갈아타기 순서"
            summary={`${result.steps.length}단계 중 ${doneCount}단계 끝냈어요`}
          >
            <ol className="text-[15px] leading-snug">
              {result.steps.map((step) => {
                const key = stepKey(step);
                const done = Boolean(checkedSteps[key]);
                return (
                  <li key={key} className="flex items-start gap-3 py-2">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => onToggleStep(key)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#3A2415]"
                      aria-label={step.label}
                    />
                    <span
                      className={`min-w-0 flex-1 break-keep ${done ? 'text-[#80603F] line-through' : ''}`}
                    >
                      <b className="tabular-nums">{step.order}.</b> {step.label}{' '}
                      {step.url && (
                        <a
                          href={step.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold whitespace-nowrap underline underline-offset-4"
                        >
                          바로 가기
                        </a>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </FoldSection>
        </section>
      )}

      {hasTips && (
        <section id="sec-tips" className="section-rule scroll-mt-32 lg:scroll-mt-20">
          <FoldSection
            title="추가로 아끼는 방법"
            summary={[
              iosWarnings.length > 0 && `앱스토어 결제 주의 ${iosWarnings.length}건`,
              mvnoTips.length > 0 && `알뜰폰 요금제 ${mvnoTips.length}건`,
              advisoryCards.length > 0 && '할인 카드',
            ]
              .filter(Boolean)
              .join(', ')}
          >
            <div className="space-y-5 text-[15px] leading-relaxed break-keep">
              {iosWarnings.length > 0 && (
                <div>
                  <h3 className="font-bold">아이폰 앱 안에서 결제하면 더 비싸요</h3>
                  <ul>
                    {iosWarnings.map((warning) => {
                      const href = buildBrandPath(warning.brandId);
                      return (
                        <li
                          key={warning.brandId}
                          className="flex flex-wrap items-center justify-between gap-x-4"
                        >
                          <span>
                            <a
                              href={href}
                              onClick={(e) => handleNavClick(e, href, onNavigate)}
                              className="underline underline-offset-4"
                            >
                              {warning.brandName}
                            </a>{' '}
                            웹보다 월{' '}
                            <b className="text-[#A9311D] tabular-nums">
                              {warning.extraFeeKrw.toLocaleString('ko-KR')}원
                            </b>{' '}
                            더 내요
                          </span>
                          <label className="tap-target inline-flex cursor-pointer items-center gap-2 font-semibold whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={detectedIosBrandIds.includes(warning.brandId)}
                              onChange={() => onToggleIosBrand(warning.brandId)}
                              className="h-5 w-5 shrink-0 cursor-pointer accent-[#3A2415]"
                            />
                            앱으로 결제 중
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {mvnoTips.map((tip) => (
                <div key={tip.brandId}>
                  <h3 className="font-bold">{tip.title}</h3>
                  <p className="text-[#6B4B2E]">{tip.summary}</p>
                </div>
              ))}

              {advisoryCards.length > 0 && (
                <div>
                  <h3 className="font-bold">구독료를 깎아주는 카드(카드사 확인)</h3>
                  <ul className="text-[#6B4B2E]">
                    {advisoryCards.slice(0, 3).map((card) => (
                      <li key={card.id}>
                        <b className="text-[#3A2415]">{card.name}</b>: {card.benefitSummary}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </FoldSection>
        </section>
      )}
    </>
  );
}
