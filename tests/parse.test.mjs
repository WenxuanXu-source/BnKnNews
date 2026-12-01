import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, parseHtmlCards, parseHtmlLinks, parseHtmlTable } from '../scripts/lib/parse.mjs';

test('parseFeed reads RSS items with CDATA and Dublin Core', () => {
  const xml = `<?xml version="1.0"?>
    <rss version="2.0"><channel>
      <item>
        <title><![CDATA[The Light of Spirit]]></title>
        <link>https://example.org/a</link>
        <pubDate>Mon, 30 Nov 2026 10:00:00 +0000</pubDate>
        <description><![CDATA[<p>A <b>review</b>.</p>]]></description>
        <dc:creator>Hao Ji</dc:creator>
        <category>Early China</category>
      </item>
    </channel></rss>`;

  const [item] = parseFeed(xml);
  assert.equal(item.title, 'The Light of Spirit');
  assert.equal(item.link, 'https://example.org/a');
  assert.match(item.date, /30 Nov 2026/);
  assert.equal(item.summary, 'A review.');
  assert.deepEqual(item.authors, ['Hao Ji']);
  assert.deepEqual(item.categories, ['Early China']);
});

test('parseFeed reads Atom entries and alternate links', () => {
  const xml = `<feed><entry>
      <title>Book</title>
      <link rel="self" href="https://example.org/self"/>
      <link rel="alternate" href="https://example.org/b"/>
      <published>2026-11-29T00:00:00Z</published>
      <summary>Short notice</summary>
      <author><name>Jane Doe</name></author>
    </entry></feed>`;

  const [item] = parseFeed(xml);
  assert.equal(item.link, 'https://example.org/b');
  assert.equal(item.date, '2026-11-29T00:00:00Z');
  assert.deepEqual(item.authors, ['Jane Doe']);
});

test('parseHtmlTable skips rows without a dated link', () => {
  const html = `<table>
    <tr><td>1</td><td><a href="/a">Title A</a></td><td>x</td><td>2026-11-30</td></tr>
    <tr><td>2</td><td><a href="/b">Undated</a></td><td>x</td><td>—</td></tr>
    <tr><td>3</td><td>No link</td><td>x</td><td>2026-11-29</td></tr>
  </table>`;

  const items = parseHtmlTable(html, { titleCell: 1, dateCell: 3, baseUrl: 'https://example.org' });
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Title A');
  assert.equal(items[0].link, 'https://example.org/a');
  assert.equal(items[0].date, '2026-11-30');
});

test('parseHtmlCards strips a leading date from the summary', () => {
  const html = `<div class="card">
      <p class="card-title"><a href="/post/1">News one</a></p>
      <p class="card-text">2026-11-30 Something happened.</p>
    </div>
    <div class="card">
      <p class="card-title"><a href="/post/2">News two</a></p>
      <p class="card-text">No date here.</p>
    </div>`;

  const items = parseHtmlCards(html, {
    blockSplit: '<div class="card"',
    linkPattern: '/post/\\d+',
    datePattern: '\\d{4}-\\d{2}-\\d{2}',
    baseUrl: 'https://example.org',
  });

  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'News one');
  assert.equal(items[0].date, '2026-11-30');
  assert.equal(items[0].summary, 'Something happened.');
  assert.equal(items[1].date, '');
});

test('parseHtmlLinks reads a title block and a date inside the link', () => {
  const html = `
    <a href="https://bmcr.example/2026/2026.11.30/" class="ref-wrapper">
      <small class="ref-id">BMCR 2026.11.30</small>
      <p class="ref-title">Time, tense, and genre in ancient Greek literature</p>
    </a>
    <a href="https://bmcr.example/about">About</a>`;

  const items = parseHtmlLinks(html, {
    linkPattern: '/20\\d{2}/20\\d{2}\\.\\d{2}\\.\\d{2}/',
    titlePattern: '<p\\b[^>]*class\\s*=\\s*["\']ref-title["\'][^>]*>([\\s\\S]*?)</p>',
    datePattern: '20\\d{2}\\.\\d{2}\\.\\d{2}',
    baseUrl: 'https://bmcr.example',
  });

  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Time, tense, and genre in ancient Greek literature');
  assert.equal(items[0].date, '2026-11-30');
  assert.equal(items[0].link, 'https://bmcr.example/2026/2026.11.30/');
});
