import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dedupeAndMerge } from './normalize.mjs';
import { isoWeekKey, monthKey, todayISO } from './util.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '../..');
export const DATA_DIR = path.join(ROOT, 'data');
export const ITEMS_DIR = path.join(DATA_DIR, 'items');
export const REPORTS_DIR = path.join(DATA_DIR, 'reports');
export const SOURCES_PATH = path.join(DATA_DIR, 'sources.json');
export const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');
export const FEED_PATH = path.join(ROOT, 'feed.xml');

export async function ensureDirs() {
  await fs.mkdir(ITEMS_DIR, { recursive: true });
  await fs.mkdir(path.join(REPORTS_DIR, 'weekly'), { recursive: true });
  await fs.mkdir(path.join(REPORTS_DIR, 'monthly'), { recursive: true });
}

export async function readJSON(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function writeText(file, text) {
  let current = '';
  try {
    current = await fs.readFile(file, 'utf8');
  } catch {
    current = '';
  }
  if (current === text) return false;
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await fs.writeFile(temp, text, 'utf8');
  await fs.rename(temp, file);
  return true;
}

export async function writeJSON(file, value) {
  return writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

export async function readSources() {
  const data = await readJSON(SOURCES_PATH);
  if (!data) throw new Error('data/sources.json is missing');
  return data;
}

export async function readManifest() {
  return readJSON(MANIFEST_PATH, null);
}

export function itemFile(month) {
  return path.join(ITEMS_DIR, `${month}.json`);
}

export function reportFile(type, id) {
  return path.join(REPORTS_DIR, type, `${id}.json`);
}

export async function listMonths() {
  let entries = [];
  try {
    entries = await fs.readdir(ITEMS_DIR);
  } catch {
    return [];
  }
  return entries
    .filter((name) => /^\d{4}-\d{2}\.json$/.test(name))
    .map((name) => name.replace(/\.json$/, ''))
    .sort();
}

export async function readMonth(month) {
  const data = await readJSON(itemFile(month));
  if (!data || !Array.isArray(data.items)) return null;
  return data;
}

export async function readAllItems() {
  const months = await listMonths();
  const items = [];
  for (const month of months) {
    const data = await readMonth(month);
    if (data) items.push(...data.items);
  }
  return items;
}

export function sortItems(items) {
  return [...items].sort((a, b) => {
    if (a.published !== b.published) return a.published < b.published ? 1 : -1;
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
  });
}

export async function mergeItemsIntoStore(incoming, nowISO) {
  await ensureDirs();
  const existing = await readAllItems();
  const existingIds = new Set(existing.map((item) => item.id));
  const added = incoming.filter((item) => !existingIds.has(item.id)).length;
  const merged = dedupeAndMerge([...existing, ...incoming]);

  const groups = new Map();
  for (const item of merged) {
    const month = monthKey(item.published);
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(item);
  }

  const written = [];
  for (const [month, items] of [...groups.entries()].sort()) {
    const updated = items.map((item) => item.firstSeen).filter(Boolean).sort().at(-1) || nowISO;
    const payload = {
      month,
      updated,
      count: items.length,
      items: sortItems(items),
    };
    if (await writeJSON(itemFile(month), payload)) written.push(month);
  }

  return { total: merged.length, added, written };
}

export function groupByMonth(items) {
  const groups = new Map();
  for (const item of items) {
    const month = monthKey(item.published);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(item);
  }
  return new Map([...groups.entries()].sort());
}

export function computeStats(items, sources, now = new Date()) {
  const today = todayISO(now);
  const week = isoWeekKey(today);
  const month = today.slice(0, 7);
  const byField = {};
  const byLanguage = {};

  for (const field of sources.fields || []) byField[field.id] = 0;
  for (const item of items) {
    for (const field of item.fields || []) byField[field] = (byField[field] || 0) + 1;
    const language = item.language || 'und';
    byLanguage[language] = (byLanguage[language] || 0) + 1;
  }

  return {
    total: items.length,
    thisWeek: items.filter((item) => isoWeekKey(item.published) === week).length,
    thisMonth: items.filter((item) => monthKey(item.published) === month).length,
    byField,
    byLanguage,
    languages: Object.keys(byLanguage).length,
    sourcesEnabled: (sources.sources || []).filter((source) => source.enabled !== false).length,
  };
}

export async function writeManifest({ items, sources, reports, runLog, nowISO }) {
  const visibleItems = items.filter((item) => item.visible === true);
  const months = [...groupByMonth(items).entries()].map(([month, list]) => {
    const updated = list.map((item) => item.firstSeen).filter(Boolean).sort().at(-1) || nowISO;
    return {
      month,
      count: list.filter((item) => item.visible === true).length,
      updated,
      path: `data/items/${month}.json`,
    };
  }).reverse();

  const manifest = {
    site: "Wenxuan Xu's Academic News",
    domain: 'news.wenxuanxu.uk',
    updated: nowISO,
    lastRun: runLog,
    stats: computeStats(visibleItems, sources),
    months,
    reports,
  };

  await writeJSON(MANIFEST_PATH, manifest);
  return manifest;
}
