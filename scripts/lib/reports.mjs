import { readJSON, reportFile, sortItems, writeJSON } from './store.mjs';
import { isoWeekKey, isoWeekRange, monthKey, monthRange, todayISO } from './util.mjs';

function countMap(items, keyFn) {
  const out = {};
  for (const item of items) {
    for (const key of keyFn(item)) {
      if (!key) continue;
      out[key] = (out[key] || 0) + 1;
    }
  }
  return out;
}

function byScore(a, b) {
  if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
  if (a.published !== b.published) return a.published < b.published ? 1 : -1;
  return 0;
}

function pickHighlights(sections, periodItems, max = 6) {
  const chosen = [];
  const seen = new Set();
  for (const section of sections) {
    const top = [...section.items].sort(byScore).find((item) => !seen.has(item.id));
    if (top) {
      chosen.push(top);
      seen.add(top.id);
    }
  }
  const rest = [...periodItems].sort(byScore).filter((item) => !seen.has(item.id));
  while (chosen.length < max && rest.length) {
    const item = rest.shift();
    chosen.push(item);
    seen.add(item.id);
  }
  return chosen;
}

function makeLead(type, sections, periodItems, sources) {
  const total = periodItems.length;
  const sectionMeta = sections.map((section) => {
    const field = (sources.fields || []).find((entry) => entry.id === section.field);
    return {
      count: section.count,
      en: field?.shortEn || field?.en || section.field,
      zh: field?.zh || section.field,
    };
  });
  const languages = new Set(periodItems.map((item) => item.language).filter(Boolean));
  const sourceIds = new Set(periodItems.flatMap((item) => item.sourceIds || []));
  const unit = type === 'weekly' ? 'week' : 'month';
  const unitZh = type === 'weekly' ? '週' : '月';

  if (total === 0) {
    return {
      en: `No new items were recorded this ${unit}. The scan runs every day and will fill the next digest automatically.`,
      zh: `本${unitZh}暫無新動態。系統每日自動掃描，下一期將自動補齊。`,
    };
  }

  const enBits = sectionMeta.map((item) => `${item.count} in ${item.en}`).join(', ');
  const zhBits = sectionMeta.map((item) => `${item.zh} ${item.count} 條`).join('、');

  return {
    en: `The scan recorded ${total} new ${total === 1 ? 'item' : 'items'} this ${unit}${enBits ? `: ${enBits}` : ''} — ${sourceIds.size} sources in ${languages.size} ${languages.size === 1 ? 'language' : 'languages'}.`,
    zh: `本${unitZh}共收錄 ${total} 條新動態${zhBits ? `：${zhBits}` : ''}，涵蓋 ${sourceIds.size} 個來源、${languages.size} 種語言。`,
  };
}

export function buildReportData(items, sources, type, id, nowISO) {
  const range = type === 'weekly' ? isoWeekRange(id) : monthRange(id);
  if (!range) return null;

  const visibleItems = items.filter((item) => item.visible === true);
  const periodItems = visibleItems.filter((item) => item.published >= range.start && item.published <= range.end);
  const fields = sources.fields || [];
  const sections = fields
    .map((field) => {
      const fieldItems = sortItems(periodItems.filter((item) => (item.fields || []).includes(field.id)));
      return {
        field: field.id,
        title: { en: field.en, zh: field.zh },
        count: fieldItems.length,
        items: fieldItems,
      };
    })
    .filter((section) => section.count > 0);

  const counts = {
    byField: countMap(periodItems, (item) => item.fields || []),
    byLanguage: countMap(periodItems, (item) => [item.language || 'und']),
    byType: countMap(periodItems, (item) => [item.type || 'article']),
  };

  return {
    id,
    type,
    period: id,
    range,
    generated: null,
    count: periodItems.length,
    counts,
    lead: makeLead(type, sections, periodItems, sources),
    summary: null,
    highlights: pickHighlights(sections, periodItems, 6),
    sections,
  };
}

function stableReport(report) {
  return JSON.stringify({ ...report, generated: undefined, summary: null });
}

async function writeReport(report, nowISO) {
  const file = reportFile(report.type, report.id);
  const existing = await readJSON(file);

  if (existing && stableReport(existing) === stableReport(report)) {
    return { changed: false, report: existing };
  }

  const final = { ...report, generated: nowISO, summary: null };
  await writeJSON(file, final);
  return { changed: true, report: final };
}

function manifestEntry(report) {
  return {
    id: report.id,
    type: report.type,
    count: report.count,
    start: report.range.start,
    end: report.range.end,
    counts: { byField: report.counts.byField },
    generated: report.generated,
    path: `data/reports/${report.type}/${report.id}.json`,
  };
}

export async function attachSummary(report, summary) {
  if (!summary || !summary.en || !summary.zh) return false;
  const file = reportFile(report.type, report.id);
  const existing = await readJSON(file);
  if (!existing || existing.count !== report.count) return false;
  return writeJSON(file, { ...existing, summary });
}

export async function writeReports(items, sources, now = new Date()) {
  const nowISO = now.toISOString();
  const today = todayISO(now);
  const currentWeek = isoWeekKey(today);
  const currentMonth = monthKey(today);
  const visibleItems = items.filter((item) => item.visible === true);

  const weeklyIds = new Set(visibleItems.map((item) => isoWeekKey(item.published)).filter(Boolean));
  weeklyIds.add(currentWeek);
  const monthlyIds = new Set(visibleItems.map((item) => monthKey(item.published)).filter(Boolean));
  monthlyIds.add(currentMonth);

  const entries = { weekly: [], monthly: [] };
  const changedReports = [];

  for (const id of [...weeklyIds].sort().reverse()) {
    const report = buildReportData(items, sources, 'weekly', id, nowISO);
    if (!report) continue;
    if (report.count === 0 && id !== currentWeek) continue;
    const { changed, report: final } = await writeReport(report, nowISO);
    entries.weekly.push(manifestEntry(final));
    if (changed) changedReports.push(final);
  }

  for (const id of [...monthlyIds].sort().reverse()) {
    const report = buildReportData(items, sources, 'monthly', id, nowISO);
    if (!report) continue;
    if (report.count === 0 && id !== currentMonth) continue;
    const { changed, report: final } = await writeReport(report, nowISO);
    entries.monthly.push(manifestEntry(final));
    if (changed) changedReports.push(final);
  }

  entries.weekly.sort((a, b) => (a.id < b.id ? 1 : -1));
  entries.monthly.sort((a, b) => (a.id < b.id ? 1 : -1));

  return { entries, changedReports };
}
