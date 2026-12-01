import { decodeEntities, normalizeSpace, stripTags, toISODate, unique } from './util.mjs';

export function cleanText(value) {
  return stripTags(String(value ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
}

export function absoluteUrl(href, base) {
  const raw = String(href ?? '').trim();
  if (!raw) return '';
  try {
    return new URL(raw, base || undefined).href;
  } catch {
    return raw;
  }
}

function extractTag(block, names) {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = block.match(new RegExp(`<${escaped}\\b[^>]*>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
    if (match) return match[1];
  }
  return '';
}

function extractLink(block) {
  const candidates = [];
  for (const match of block.matchAll(/<link\b([^>]*)\/?>/gi)) {
    const attrs = match[1] || '';
    const href = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const rel = attrs.match(/\brel\s*=\s*["']([^"']+)["']/i)?.[1] || '';
    candidates.push({ href: decodeEntities(href.trim()), rel });
  }
  if (candidates.length) {
    const alternate = candidates.find((item) => !item.rel || item.rel.includes('alternate'));
    return (alternate || candidates[0]).href;
  }
  const textLink = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
  return textLink ? cleanText(textLink[1]) : '';
}

function extractAuthors(block) {
  const authors = [];
  for (const tag of ['dc:creator', 'creator', 'author']) {
    const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
    for (const match of block.matchAll(pattern)) {
      let value = match[1];
      if (tag === 'author') {
        const name = value.match(/<name\b[^>]*>([\s\S]*?)<\/name>/i)?.[1];
        if (name) value = name;
      }
      const author = cleanText(value);
      if (author) authors.push(author);
    }
  }
  return unique(authors);
}

function extractCategories(block) {
  const categories = [];
  for (const match of block.matchAll(/<category\b([^>]*)\/?>/gi)) {
    const attrs = match[1] || '';
    const term = attrs.match(/\bterm\s*=\s*["']([^"']+)["']/i)?.[1];
    if (term) categories.push(decodeEntities(term));
  }
  for (const match of block.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)) {
    const value = cleanText(match[1]);
    if (value) categories.push(value);
  }
  return unique(categories);
}

export function parseFeed(xml) {
  const rssItems = [...String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((match) => match[1]);
  const atomEntries = [...String(xml).matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)].map((match) => match[1]);
  const blocks = rssItems.length ? rssItems : atomEntries;

  return blocks
    .map((block) => ({
      title: cleanText(extractTag(block, ['title'])),
      link: extractLink(block),
      date: normalizeSpace(cleanText(extractTag(block, ['pubDate', 'published', 'updated', 'dc:date', 'date']))),
      summary: cleanText(extractTag(block, ['description', 'summary', 'content:encoded', 'content'])),
      authors: extractAuthors(block),
      categories: extractCategories(block),
    }))
    .filter((item) => item.title && item.link);
}

export function parseHtmlTable(html, config = {}) {
  const {
    titleCell = 1,
    dateCell = 3,
    baseUrl = '',
    maxItems = 60,
  } = config;
  const items = [];

  for (const rowMatch of String(html).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...rowMatch[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((match) => match[1]);
    if (cells.length <= Math.max(titleCell, dateCell)) continue;

    const anchor = cells[titleCell].match(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) continue;

    const title = cleanText(anchor[2]);
    const href = decodeEntities(anchor[1].trim());
    const dateText = cleanText(cells[dateCell]);
    const dateRaw = dateText.match(/\d{4}[-/]\d{1,2}[-/]\d{1,2}/)?.[0] || dateText;
    const date = toISODate(dateRaw);
    if (!title || !href || !date) continue;

    items.push({
      title,
      link: absoluteUrl(href, baseUrl),
      date,
      summary: '',
      authors: [],
      categories: [],
    });
    if (items.length >= maxItems) break;
  }

  return items;
}

export function parseHtmlCards(html, config = {}) {
  const {
    blockSplit,
    linkPattern = 'href="([^"]+)"',
    datePattern = '\\d{4}-\\d{2}-\\d{2}',
    baseUrl = '',
    maxItems = 60,
  } = config;
  if (!blockSplit) return [];

  const chunks = String(html).split(blockSplit).slice(1);
  const linkRe = new RegExp(`<a\\b[^>]*href\\s*=\\s*["']([^"']*${linkPattern}[^"']*)["'][^>]*>([\\s\\S]*?)<\\/a>`, 'i');
  const dateRe = new RegExp(datePattern);
  const items = [];

  for (const chunk of chunks) {
    const linkMatch = chunk.match(linkRe);
    if (!linkMatch) continue;

    const link = absoluteUrl(decodeEntities(linkMatch[1]), baseUrl);
    const title = cleanText(linkMatch[2]);
    const date = toISODate(chunk.match(dateRe)?.[0] || '');

    let summary = '';
    const textMatch = chunk.match(/<p\b[^>]*class\s*=\s*["'][^"']*card-text[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    if (textMatch) {
      summary = cleanText(textMatch[1]);
      if (date && summary.startsWith(date)) summary = summary.slice(date.length).trim();
    }

    if (!title || !link) continue;
    items.push({ title, link, date, summary, authors: [], categories: [] });
    if (items.length >= maxItems) break;
  }

  return items;
}

export function parseHtmlLinks(html, config = {}) {
  const {
    linkPattern = 'href="([^"]+)"',
    titlePattern = '',
    datePattern = '\\d{4}-\\d{2}-\\d{2}',
    baseUrl = '',
    maxItems = 60,
    windowSize = 900,
  } = config;

  const source = String(html);
  const anchorRe = new RegExp(
    `<a\\b[^>]*href\\s*=\\s*["']([^"']*${linkPattern}[^"']*)["'][^>]*>([\\s\\S]*?)<\\/a>`,
    'gi',
  );
  const matches = [...source.matchAll(anchorRe)];
  const dateRe = new RegExp(datePattern);
  const titleRe = titlePattern ? new RegExp(titlePattern, 'i') : null;
  const items = [];

  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const start = match.index ?? 0;
    const nextStart = matches[index + 1]?.index ?? source.length;
    const window = source.slice(start, Math.min(nextStart, start + windowSize));

    const link = absoluteUrl(decodeEntities(match[1]), baseUrl);
    const title = titleRe
      ? cleanText(window.match(titleRe)?.[1] || '')
      : cleanText(match[2]);
    if (!title || !link) continue;

    let date = toISODate(window.match(dateRe)?.[0] || '');
    if (!date) {
      const after = source.slice(start + match[0].length, Math.min(nextStart, start + match[0].length + windowSize));
      date = toISODate(after.match(dateRe)?.[0] || '');
    }

    items.push({ title, link, date, summary: '', authors: [], categories: [] });
    if (items.length >= maxItems) break;
  }

  return items;
}
