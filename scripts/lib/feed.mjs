import { writeText } from './store.mjs';
import { escapeXml } from './util.mjs';
import { FEED_PATH } from './store.mjs';

export async function writeFeed(items, sources, now = new Date()) {
  const visible = items.filter((item) => item.visible === true);
  const sorted = [...visible].sort((a, b) => {
    if (a.published !== b.published) return a.published < b.published ? 1 : -1;
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    return 0;
  }).slice(0, 80);

  const latestSeen = sorted.map((item) => item.firstSeen).filter(Boolean).sort().at(-1) || now.toISOString();
  const fieldNames = new Map((sources.fields || []).map((field) => [field.id, field.en]));

  const entries = sorted.map((item) => {
    const fields = (item.fields || []).map((field) => fieldNames.get(field) || field).join(', ');
    const meta = [fields, item.type, item.venue, item.language?.toUpperCase()].filter(Boolean).join(' · ');
    const description = [meta, item.authors?.length ? item.authors.join(', ') : '', item.summary || '']
      .filter(Boolean)
      .join(' — ');

    return `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.url)}</link>
      <guid isPermaLink="false">${escapeXml(item.id)}</guid>
      <pubDate>${new Date(`${item.published}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeXml(description)}</description>
      ${(item.fields || []).map((field) => `<category>${escapeXml(field)}</category>`).join('\n      ')}
      <category>${escapeXml(item.language || 'und')}</category>
    </item>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Wenxuan Xu's Academic News</title>
    <link>https://news.wenxuanxu.uk/</link>
    <description>Weekly and monthly digests of new research in Early China, Greek and Roman Classics, and Assyriology.</description>
    <language>en</language>
    <copyright>Wenxuan Xu</copyright>
    <lastBuildDate>${new Date(latestSeen).toUTCString()}</lastBuildDate>
    <ttl>720</ttl>
    <atom:link href="https://news.wenxuanxu.uk/feed.xml" rel="self" type="application/rss+xml"/>
${entries}
  </channel>
</rss>
`;

  return writeText(FEED_PATH, xml);
}
