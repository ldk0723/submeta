import { describe, expect, it } from 'vitest';
import snapshotJson from '../data/snapshot.json';
import { pickAuditQuestions } from '../server/genrank';
import type { SnapshotData } from '../src/engine/types';

const snapshot = snapshotJson as unknown as SnapshotData;

describe('감사 질문 선택', () => {
  it('가격·구독 질문을 먼저, 모자라면 점수 순으로 채우고 측정이 끝난 질문은 뺀다', () => {
    const question = (text: string, score: number, status = 'active') => ({ text, score, status });
    expect(
      pickAuditQuestions([
        question('한국어 잘하는 챗봇은?', 90),
        question('업무용 챗봇은?', 80),
        question('무료 챗봇은?', 10),
        question('가성비 좋은 챗봇은?', 100, 'retired'),
      ]).map((q) => q.text),
    ).toEqual(['무료 챗봇은?', '한국어 잘하는 챗봇은?']);
  });

  it('저장된 스냅샷도 서버와 같은 규칙으로 고른 질문만 감사한다', () => {
    for (const category of Object.values(snapshot.categories)) {
      const audited = category.questions.filter((q) => q.audit).map((q) => q.slug);
      const picked = pickAuditQuestions(category.questions).map((q) => q.slug);
      expect(audited.sort()).toEqual(picked.sort());
    }
  });
});
