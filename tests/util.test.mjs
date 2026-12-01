import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  clampText,
  decodeEntities,
  escapeXml,
  isoWeekKey,
  isoWeekRange,
  monthKey,
  monthRange,
  stripTags,
  titleKey,
  toISODate,
} from '../scripts/lib/util.mjs';

test('toISODate accepts common metadata shapes', () => {
  assert.equal(toISODate('2026-11-30'), '2026-11-30');
  assert.equal(toISODate('2026/3/5'), '2026-03-05');
  assert.equal(toISODate('2026.11.30'), '2026-11-30');
  assert.equal(toISODate('2026-03'), '2026-03-01');
  assert.equal(toISODate('2026'), '2026-01-01');
  assert.equal(toISODate([2026, 3]), '2026-03-01');
  assert.equal(toISODate({ 'date-parts': [[2026, 3, 9]] }), '2026-03-09');
  assert.equal(toISODate(''), '');
  assert.equal(toISODate('not a date'), '');
});

test('ISO week keys and ranges cross year boundaries correctly', () => {
  assert.equal(isoWeekKey('2026-01-01'), '2026-W01');
  assert.equal(isoWeekKey('2026-11-30'), '2026-W49');
  assert.equal(isoWeekKey('2021-01-01'), '2020-W53');

  assert.deepEqual(isoWeekRange('2026-W01'), { start: '2025-12-29', end: '2026-01-04' });
  assert.deepEqual(isoWeekRange('2020-W53'), { start: '2020-12-28', end: '2021-01-03' });
  assert.equal(isoWeekRange('bad'), null);
});

test('month keys and ranges handle leap years', () => {
  assert.equal(monthKey('2026-11-30'), '2026-11');
  assert.deepEqual(monthRange('2024-02'), { start: '2024-02-01', end: '2024-02-29' });
  assert.deepEqual(monthRange('2026-12'), { start: '2026-12-01', end: '2026-12-31' });
  assert.equal(monthRange('2026-13'), null);
});

test('date arithmetic is UTC based', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('entities and markup are cleaned', () => {
  assert.equal(decodeEntities('A &amp; B &#39;c&#39; &#x2014; d'), 'A & B \'c\' — d');
  assert.equal(stripTags('<p>Hello <em>world</em></p><script>bad()</script>'), 'Hello world');
  assert.equal(clampText('one two three four', 9), 'one two…');
});

test('titles are normalised for de-duplication', () => {
  assert.equal(titleKey('The  Light of Spirit 神: Ritual Sacrifice!'), 'the light of spirit 神 ritual sacrifice');
  assert.equal(titleKey('Café Études'), 'cafe etudes');
  assert.equal(titleKey('   '), '');
});

test('XML escaping covers all five entities', () => {
  assert.equal(escapeXml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;');
});
