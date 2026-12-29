import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { FlexibilityAuditTab } from '../src/components/FlexibilityAuditTab';
import { HeroAuditHeader } from '../src/components/HeroAuditHeader';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import { PRESETS } from '../src/engine/catalog';
import type { SnapshotData } from '../src/engine/types';

describe('real snapshot UI rendering regression', () => {
  it('renders HeroAuditHeader and FlexibilityAuditTab cleanly with real data/snapshot.json', () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'data/snapshot.json'),
      'utf8',
    );
    const snapshot = JSON.parse(raw) as SnapshotData;
    const scores = computeFlexibilityScores(snapshot, {
      fxRate: 1339,
      referenceDate: '2026-12-28',
    });

    expect(typeof snapshot.categories['software-ai-assistants'].citations.answers).toBe(
      'number',
    );

    const heroHtml = renderToStaticMarkup(
      React.createElement(HeroAuditHeader, {
        snapshot,
        fxRate: 1339,
        sourceLabel: '최신 스냅샷',
        activeTab: 'audit',
        onTabChange: () => {},
        activePresetId: PRESETS[0].id,
        onApplyPreset: () => {},
        onReset: () => {},
        rankChangeNotice: null,
        onDismissNotice: () => {},
      }),
    );
    expect(heroHtml).toContain(`AI ${snapshot.totalQuestions}문항 사각지대`);

    const tabHtml = renderToStaticMarkup(
      React.createElement(FlexibilityAuditTab, {
        snapshot,
        flexibilityScores: scores,
        selectedBrandIds: ['chatgpt', 'youtube-premium'],
        onAddBrandToReceipt: () => {},
      }),
    );
    expect(tabHtml).toContain('질문 근거 보기');
    expect(tabHtml).toContain('인용 출처 분석 대상 답변: 42건');
    expect(tabHtml).toContain('역전 추천');
  });
});
