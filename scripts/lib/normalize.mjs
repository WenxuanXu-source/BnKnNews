import { clampText, normalizeSpace, sha1, titleKey, unique } from './util.mjs';

const TYPE_RANK = {
  book: 6,
  review: 5,
  article: 4,
  chapter: 4,
  thesis: 3,
  conference: 3,
  cfp: 2.5,
  report: 2,
  dataset: 2,
  news: 1.5,
  talk: 1,
  poster: 1,
  preprint: 1,
};

const NOISE_TITLE = /^(cover|front matter|back matter|index|table of contents|contents|editorial board|masthead|title page|prelims|list of (contributors|books|reviewers|figures|tables)|notes on contributors|contributors|abbreviations|acknowledg(e)?ments?|erratum|corrigendum|correction|retraction|call for papers|introduction|conclusion|preface|foreword|part \d+\s*[:：])/i;
const NOISE_FRAGMENT = /(erratum|corrigendum|retraction notice|expression of concern)/i;

export function isNoiseTitle(title) {
  const text = normalizeSpace(title);
  return !text || text.length < 6 || /^\d+$/.test(text) || NOISE_TITLE.test(text) || NOISE_FRAGMENT.test(text);
}

export function mapCrossrefType(type) {
  const map = {
    'journal-article': 'article',
    'book-chapter': 'chapter',
    book: 'book',
    monograph: 'book',
    'edited-book': 'book',
    'reference-entry': 'chapter',
    dissertation: 'thesis',
    'posted-content': 'preprint',
    dataset: 'dataset',
    report: 'report',
    'proceedings-article': 'conference',
    'peer-review': 'review',
  };
  return map[type] || 'article';
}

export function mapOpenAlexType(type) {
  const map = {
    article: 'article',
    review: 'review',
    book: 'book',
    'book-chapter': 'chapter',
    dissertation: 'thesis',
    preprint: 'preprint',
  };
  return map[type] || 'article';
}

export function mapHalType(type) {
  const map = {
    ART: 'article',
    THESE: 'thesis',
    HDR: 'thesis',
    COUV: 'chapter',
    OUVRAGE: 'book',
    COMM: 'conference',
    POSTER: 'poster',
    BLOG: 'news',
    RAPPORT: 'report',
    ETAB: 'book',
  };
  return map[String(type || '').toUpperCase()] || 'article';
}

export function normalizeDoi(value) {
  return String(value ?? '')
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .toLowerCase();
}

export function normalizeUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|ref|source|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
    }
    url.hash = '';
    return url.href.replace(/\/$/, '');
  } catch {
    return raw;
  }
}

export function makeId(item) {
  const doi = normalizeDoi(item.doi);
  if (doi) return `doi:${doi}`;
  const url = normalizeUrl(item.url || item.link);
  if (url) return `url:${sha1(url).slice(0, 16)}`;
  return `t:${sha1(`${titleKey(item.title)}|${String(item.published || '').slice(0, 4)}`).slice(0, 16)}`;
}

function normalizeAuthors(authors) {
  return unique(
    (Array.isArray(authors) ? authors : [])
      .map((author) => normalizeSpace(typeof author === 'string' ? author : author?.name))
      .filter((author) => author && author.length < 200),
  );
}

export function scoreItem(item) {
  const rank = TYPE_RANK[item.type] ?? 3;
  const weight = Number(item.weight ?? 1);
  return rank * 10 + weight * 2 + (item.summary ? 2 : 0) + (item.doi ? 1 : 0);
}

export function normalizeItem(raw, source, context) {
  const title = normalizeSpace(raw.title);
  if (!title) return null;

  const published = raw.published || raw.date || context.today;
  const doi = normalizeDoi(raw.doi || (String(raw.url || '').includes('doi.org/') ? raw.url : ''));
  const url = normalizeUrl(raw.url || raw.link || (doi ? `https://doi.org/${doi}` : ''));
  const type = raw.type || source.defaultType || 'article';
  const language = raw.language || source.language || '';
  const item = {
    id: '',
    title,
    authors: normalizeAuthors(raw.authors),
    type,
    fields: unique([...(raw.fields || []), source.field]),
    language,
    languages: unique([...(raw.languages || []), language]),
    venue: normalizeSpace(raw.venue || ''),
    publisher: normalizeSpace(raw.publisher || ''),
    url: url || (doi ? `https://doi.org/${doi}` : ''),
    doi,
    published,
    firstSeen: raw.firstSeen || (source.firstSeenFromPublished && published ? published : context.nowISO),
    summary: clampText(raw.summary || '', 900),
    tags: unique([...(raw.tags || []), ...(raw.categories || [])].map((tag) => normalizeSpace(tag)).filter(Boolean)).slice(0, 8),
    sourceIds: unique([...(raw.sourceIds || []), source.id]),
    weight: Number(source.weight ?? 1),
  };

  item.id = makeId(item);
  if (!item.id) return null;
  item.score = scoreItem(item);
  return item;
}

export function mergeItems(existing, incoming) {
  const merged = { ...existing };
  merged.title = incoming.title.length > existing.title.length ? incoming.title : existing.title;
  merged.authors = unique([...existing.authors, ...incoming.authors]);
  merged.fields = unique([...existing.fields, ...incoming.fields]);
  merged.languages = unique([...existing.languages, ...incoming.languages]);
  merged.language = existing.language || incoming.language;
  merged.venue = existing.venue || incoming.venue;
  merged.publisher = existing.publisher || incoming.publisher;
  merged.summary = (incoming.summary || '').length > (existing.summary || '').length ? incoming.summary : existing.summary;
  merged.tags = unique([...existing.tags, ...incoming.tags]).slice(0, 8);
  merged.sourceIds = unique([...existing.sourceIds, ...incoming.sourceIds]);
  merged.doi = existing.doi || incoming.doi;
  merged.url = existing.url || incoming.url;
  merged.published = [existing.published, incoming.published].filter(Boolean).sort()[0] || existing.published;
  merged.firstSeen = [existing.firstSeen, incoming.firstSeen].filter(Boolean).sort()[0] || existing.firstSeen;
  merged.type = (TYPE_RANK[incoming.type] ?? 0) > (TYPE_RANK[existing.type] ?? 0) ? incoming.type : existing.type;
  merged.score = Math.max(existing.score || 0, incoming.score || 0);
  merged.weight = Math.max(existing.weight || 0, incoming.weight || 0);
  merged.id = existing.id;
  return merged;
}

export function dedupeAndMerge(items) {
  const byId = new Map();
  for (const item of items) {
    if (!item) continue;
    const current = byId.get(item.id);
    byId.set(item.id, current ? mergeItems(current, item) : item);
  }
  return [...byId.values()];
}
