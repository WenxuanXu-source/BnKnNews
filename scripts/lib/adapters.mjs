import { fetchJSON, fetchText } from './http.mjs';
import { parseFeed, parseHtmlCards, parseHtmlLinks, parseHtmlTable } from './parse.mjs';
import {
  isNoiseTitle,
  mapCrossrefType,
  mapHalType,
  mapOpenAlexType,
  normalizeItem,
  normalizeDoi,
} from './normalize.mjs';
import { addDays, clampText, stripTags, toISODate, todayISO, unique } from './util.mjs';

const SOURCE_BLOCKLIST = /^(hal\b|zenodo|figshare|osf\b|ssrn|research square|arxiv|knowledge commons|institutional repositor|universitätsbibliothek|semantic scholar|core\b)/i;
const TITLE_BLOCKLIST = /(cuneiform video|ai translated|grok .*translat|hidden tablet of anu)/i;
const DOI_BLOCKLIST = /^(10\.5281|10\.6084|10\.17605|10\.2139|10\.21203|10\.48550|10\.31235)\//i;

export function createContext(options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  return {
    now,
    nowISO: now.toISOString(),
    today: todayISO(now),
    limiter: options.limiter,
  };
}

function lookbackStart(source, ctx) {
  return addDays(ctx.today, -Number(source.lookbackDays || 365));
}

function inWindow(date, source, ctx) {
  if (!date) return false;
  const start = lookbackStart(source, ctx);
  const max = addDays(ctx.today, 31);
  return date >= start && date <= max;
}

function firstAuthor(entries) {
  return (entries || []).map((author) => {
    if (!author) return '';
    if (author.name) return author.name;
    return [author.given, author.family].filter(Boolean).join(' ');
  });
}

function crossrefDate(item) {
  return (
    toISODate(item['published-online']) ||
    toISODate(item.published) ||
    toISODate(item['published-print']) ||
    toISODate(item.issued)
  );
}

async function fetchCrossref(source, ctx) {
  await ctx.limiter?.wait();
  const url = new URL('https://api.crossref.org/works');
  url.searchParams.set('filter', [
    `issn:${source.issn}`,
    `from-pub-date:${lookbackStart(source, ctx)}`,
  ].join(','));
  url.searchParams.set('rows', String(Math.min(Math.max(1, Number(source.rows || 40)), 100)));
  url.searchParams.set('sort', 'published');
  url.searchParams.set('order', 'desc');
  url.searchParams.set('select', [
    'DOI', 'title', 'author', 'published', 'published-online', 'published-print',
    'issued', 'container-title', 'type', 'abstract', 'URL', 'publisher', 'subject',
  ].join(','));
  url.searchParams.set('mailto', process.env.CONTACT_EMAIL || 'bunkenjo@gmail.com');

  const payload = await fetchJSON(url.href);
  const items = payload?.message?.items || [];

  return items
    .map((entry) => {
      const title = stripTags(entry.title?.[0] || '');
      if (!title || isNoiseTitle(title)) return null;
      const published = crossrefDate(entry);
      if (!inWindow(published, source, ctx)) return null;

      const doi = normalizeDoi(entry.DOI);
      const type = source.defaultType === 'review' ? 'review' : mapCrossrefType(entry.type);
      const tags = unique([
        'journal',
        ...(Array.isArray(entry.subject) ? entry.subject.slice(0, 3) : []),
      ]);

      return normalizeItem({
        title,
        authors: firstAuthor(entry.author),
        published,
        type,
        language: source.language,
        venue: entry['container-title']?.[0] || source.name,
        publisher: entry.publisher || '',
        url: doi ? `https://doi.org/${doi}` : entry.URL || '',
        doi,
        summary: stripTags(entry.abstract || ''),
        tags,
      }, source, ctx);
    })
    .filter(Boolean);
}

function abstractFromInvertedIndex(index) {
  if (!index || typeof index !== 'object') return '';
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;
    for (const position of positions) words[position] = word;
  }
  return words.filter(Boolean).join(' ');
}

async function fetchOpenAlex(source, ctx) {
  await ctx.limiter?.wait();
  const url = new URL('https://api.openalex.org/works');
  const types = Array.isArray(source.types) && source.types.length
    ? source.types
    : ['article', 'review'];

  const filters = [
    `from_publication_date:${lookbackStart(source, ctx)}`,
    `type:${types.join('|')}`,
    'is_retracted:false',
  ];
  if (!source.issn) filters.push('has_doi:true');

  if (source.language) filters.push(`language:${source.language}`);
  if (types.every((type) => type === 'article' || type === 'review')) {
    filters.push('primary_location.source.type:journal');
  }
  if (source.issn) filters.push(`primary_location.source.issn:${source.issn}`);
  if (source.query) {
    if (source.searchMode === 'title_abstract') {
      filters.push(`title_and_abstract.search:${source.query}`);
    } else {
      url.searchParams.set('search', source.query);
    }
  }

  url.searchParams.set('filter', filters.join(','));
  url.searchParams.set('per-page', String(Math.min(Number(source.perPage || 10), 50)));
  url.searchParams.set('sort', source.sort === 'relevance' ? 'relevance_score:desc' : 'publication_date:desc');
  url.searchParams.set('select', [
    'id', 'doi', 'title', 'publication_date', 'language', 'authorships',
    'primary_location', 'type', 'abstract_inverted_index',
  ].join(','));
  url.searchParams.set('mailto', process.env.CONTACT_EMAIL || 'bunkenjo@gmail.com');
  if (process.env.OPENALEX_API_KEY) url.searchParams.set('api_key', process.env.OPENALEX_API_KEY);

  const payload = await fetchJSON(url.href);
  const results = payload?.results || [];

  return results
    .map((entry) => {
      const title = stripTags(entry.title || '');
      if (!title || isNoiseTitle(title) || TITLE_BLOCKLIST.test(title)) return null;

      const doi = normalizeDoi(entry.doi);
      if ((!doi && !source.issn) || (doi && DOI_BLOCKLIST.test(`${doi}/`))) return null;

      const sourceName = entry.primary_location?.source?.display_name || '';
      if (sourceName && SOURCE_BLOCKLIST.test(sourceName)) return null;

      const published = toISODate(entry.publication_date);
      if (!inWindow(published, source, ctx)) return null;

      const language = String(entry.language || source.language || '').toLowerCase().replace(/[-_].*$/, '') || source.language;
      const mapped = mapOpenAlexType(entry.type);
      const type = source.defaultType === 'book' && mapped === 'chapter' ? 'chapter' : mapped;

      return normalizeItem({
        title,
        authors: (entry.authorships || []).map((authorship) => authorship.author?.display_name),
        published,
        type,
        language,
        venue: sourceName || source.name,
        publisher: entry.primary_location?.source?.host_organization_name || '',
        url: doi ? `https://doi.org/${doi}` : entry.primary_location?.landing_page_url || entry.id || '',
        doi,
        summary: clampText(abstractFromInvertedIndex(entry.abstract_inverted_index), 1200),
        tags: ['openalex', entry.type],
      }, source, ctx);
    })
    .filter(Boolean);
}

async function fetchHal(source, ctx) {
  await ctx.limiter?.wait();
  const from = lookbackStart(source, ctx);
  const url = new URL('https://api.archives-ouvertes.fr/search/');
  url.searchParams.set('q', source.query);
  url.searchParams.set('fl', 'title_s,uri_s,producedDate_tdate,language_s,authFullName_s,journalTitle_s,docType_s,abstract_s,doiId_s,publisher_s');
  url.searchParams.set('rows', String(Math.min(Number(source.rows || 20), 50)));
  url.searchParams.set('sort', 'producedDate_tdate desc');
  url.searchParams.set('fq', `producedDate_tdate:[${from}T00:00:00Z TO *]`);

  const payload = await fetchJSON(url.href);
  const docs = payload?.response?.docs || [];

  return docs
    .map((entry) => {
      const title = stripTags(Array.isArray(entry.title_s) ? entry.title_s[0] : entry.title_s || '');
      if (!title || isNoiseTitle(title)) return null;
      const published = toISODate(entry.producedDate_tdate);
      if (!inWindow(published, source, ctx)) return null;

      const language = Array.isArray(entry.language_s) ? entry.language_s[0] : entry.language_s;
      const doi = normalizeDoi(entry.doiId_s);
      return normalizeItem({
        title,
        authors: entry.authFullName_s || [],
        published,
        type: mapHalType(entry.docType_s),
        language: language || source.language,
        venue: entry.journalTitle_s || entry.publisher_s || source.name,
        publisher: entry.publisher_s || '',
        url: entry.uri_s || (doi ? `https://doi.org/${doi}` : ''),
        doi,
        summary: stripTags(entry.abstract_s || ''),
        tags: ['hal', entry.docType_s].filter(Boolean),
      }, source, ctx);
    })
    .filter(Boolean);
}

async function fetchRss(source, ctx) {
  await ctx.limiter?.wait();
  const xml = await fetchText(source.url, {
    accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
  });
  const entries = parseFeed(xml);

  return entries
    .map((entry) => {
      const title = entry.title;
      if (!title || isNoiseTitle(title)) return null;
      const published = toISODate(entry.date) || ctx.today;
      if (!inWindow(published, source, ctx)) return null;
      return normalizeItem({
        title,
        authors: entry.authors,
        published,
        type: source.defaultType || 'news',
        language: source.language,
        venue: source.name,
        url: entry.link,
        summary: entry.summary,
        tags: entry.categories,
      }, source, ctx);
    })
    .filter(Boolean);
}

async function fetchHtmlTable(source, ctx) {
  await ctx.limiter?.wait();
  const html = await fetchText(source.url, { accept: 'text/html,application/xhtml+xml' });
  const entries = parseHtmlTable(html, source);

  return entries
    .map((entry) => {
      if (isNoiseTitle(entry.title)) return null;
      if (!inWindow(entry.date, source, ctx)) return null;
      return normalizeItem({
        title: entry.title,
        published: entry.date,
        type: source.defaultType || 'news',
        language: source.language,
        venue: source.name,
        url: entry.link,
        summary: entry.summary,
        tags: ['web'],
      }, source, ctx);
    })
    .filter(Boolean);
}

async function fetchHtmlCards(source, ctx) {
  await ctx.limiter?.wait();
  const html = await fetchText(source.url, { accept: 'text/html,application/xhtml+xml' });
  const entries = parseHtmlCards(html, source);

  return entries
    .map((entry) => {
      if (isNoiseTitle(entry.title)) return null;
      if (!entry.date) return null;
      const published = entry.date;
      if (!inWindow(published, source, ctx)) return null;
      return normalizeItem({
        title: entry.title,
        published,
        type: source.defaultType || 'news',
        language: source.language,
        venue: source.name,
        url: entry.link,
        summary: entry.summary,
        tags: ['web'],
      }, source, ctx);
    })
    .filter(Boolean);
}

async function fetchHtmlLinks(source, ctx) {
  await ctx.limiter?.wait();
  const html = await fetchText(source.url, { accept: 'text/html,application/xhtml+xml' });
  const entries = parseHtmlLinks(html, source);

  return entries
    .map((entry) => {
      if (isNoiseTitle(entry.title)) return null;
      if (!entry.date) return null;
      if (!inWindow(entry.date, source, ctx)) return null;
      return normalizeItem({
        title: entry.title,
        published: entry.date,
        type: source.defaultType || 'news',
        language: source.language,
        venue: source.name,
        url: entry.link,
        summary: entry.summary,
        tags: ['web'],
      }, source, ctx);
    })
    .filter(Boolean);
}

const ADAPTERS = {
  crossref: fetchCrossref,
  openalex: fetchOpenAlex,
  hal: fetchHal,
  rss: fetchRss,
  'html-table': fetchHtmlTable,
  'html-cards': fetchHtmlCards,
  'html-links': fetchHtmlLinks,
};

export async function fetchSource(source, ctx) {
  const adapter = ADAPTERS[source.type];
  if (!adapter) throw new Error(`Unknown source type: ${source.type}`);
  const items = await adapter(source, ctx);
  return items.filter(Boolean);
}

export const SUPPORTED_TYPES = Object.keys(ADAPTERS);
