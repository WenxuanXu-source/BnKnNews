import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReportData } from '../scripts/lib/reports.mjs';

const SOURCES = {
  fields: [
    { id: 'early-china', en: 'Early China', zh: '早期中國' },
    { id: 'classics', en: 'Greek & Roman Classics', zh: '希臘羅馬古典學' },
  ],
};

function item(id, visible, extra = {}) {
  return {
    id,
    title: `Title ${id}`,
    authors: ['A. Author'],
    type: 'article',
    fields: ['early-china'],
    language: 'en',
    venue: 'Early China',
    url: `https://example.org/${id}`,
    doi: '',
    published: '2026-12-03',
    summary: 'A summary.',
    score: 50,
    visible,
    ...extra,
  };
}

test('reports include only visible items', () => {
  const report = buildReportData(
    [item('a', true), item('b', false), item('c', undefined)],
    SOURCES,
    'monthly',
    '2026-12',
    '2026-12-07T00:00:00.000Z',
  );
  assert.equal(report.count, 1);
  assert.equal(report.sections.length, 1);
  assert.equal(report.sections[0].items.length, 1);
  assert.equal(report.sections[0].items[0].id, 'a');
  assert.equal(report.highlights.length, 1);
  assert.equal(report.counts.byField['early-china'], 1);
});

test('reports stay empty when nothing is visible', () => {
  const report = buildReportData(
    [item('a', false), item('b', undefined)],
    SOURCES,
    'weekly',
    '2026-W49',
    '2026-12-07T00:00:00.000Z',
  );
  assert.equal(report.count, 0);
  assert.equal(report.sections.length, 0);
  assert.equal(report.highlights.length, 0);
});
