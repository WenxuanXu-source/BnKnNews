import { createHash } from 'node:crypto';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const sha1 = (value) => createHash('sha1').update(String(value)).digest('hex');

export function pad(n, width = 2) {
  return String(n).padStart(width, '0');
}

export function normalizeSpace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  copy: '©',
  reg: '®',
  deg: '°',
  middot: '·',
};

export function decodeEntities(value) {
  return String(value ?? '').replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]+);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const hex = entity[1].toLowerCase() === 'x';
      const code = parseInt(hex ? entity.slice(2) : entity.slice(1), hex ? 16 : 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

export function stripTags(html) {
  let text = String(html ?? '');
  text = text.replace(/<script\b[\s\S]*?<\/script>/gi, ' ');
  text = text.replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  text = text.replace(/<!--[\s\S]*?-->/g, ' ');
  text = text.replace(/<(br|hr)\s*\/?>/gi, ' ');
  text = text.replace(
    /<\/?(p|div|li|ul|ol|tr|td|th|table|h[1-6]|blockquote|article|section|header|footer|figure|figcaption|dl|dt|dd|aside|nav|details|summary)\b[^>]*>/gi,
    ' ',
  );
  text = text.replace(/<[^>]+>/g, '');
  return normalizeSpace(decodeEntities(text));
}

export function clampText(value, max = 700) {
  const text = normalizeSpace(value);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const boundary = cut.lastIndexOf(' ');
  return `${(boundary > max * 0.6 ? cut.slice(0, boundary) : cut).trim()}…`;
}

function partsToISO(parts) {
  if (!Array.isArray(parts) || !parts.length) return '';
  const year = Number(parts[0]);
  if (!Number.isFinite(year)) return '';
  const month = Number(parts[1] ?? 1) || 1;
  const day = Number(parts[2] ?? 1) || 1;
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function toISODate(value) {
  if (!value) return '';
  if (Array.isArray(value)) return partsToISO(value);
  if (typeof value === 'object') {
    if (value['date-parts']) return partsToISO(value['date-parts'][0]);
    if (value.timestamp) return toISODate(new Date(value.timestamp));
    return '';
  }
  const raw = String(value).trim();
  if (!raw) return '';
  let match = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (match) return `${match[1]}-${pad(match[2])}-${pad(match[3])}`;
  match = raw.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (match) return `${match[1]}-${pad(match[2])}-01`;
  match = raw.match(/^(\d{4})$/);
  if (match) return `${match[1]}-01-01`;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return '';
}

export function isoWeekKey(dateStr) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const year = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${year}-W${pad(week)}`;
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function isoWeekRange(key) {
  const match = /^(\d{4})-W(\d{2})$/.exec(String(key));
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (week - 1) * 7);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { start: isoDate(monday), end: isoDate(sunday) };
}

export function monthKey(dateStr) {
  return String(dateStr ?? '').slice(0, 7);
}

export function monthRange(key) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(key));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const endDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${year}-${pad(month)}-01`,
    end: `${year}-${pad(month)}-${pad(endDay)}`,
  };
}

export function todayISO(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

export function dateInRange(dateStr, start, end) {
  return Boolean(dateStr) && dateStr >= start && dateStr <= end;
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function unique(values) {
  return [...new Set(values.filter((value) => value !== undefined && value !== null && value !== ''))];
}

export function titleKey(title) {
  return normalizeSpace(title)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function slug(value) {
  return titleKey(value).replace(/\s+/g, '-').slice(0, 80);
}
