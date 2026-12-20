# Wenxuan Xu's Academic News

A static, dependency-free digest of new work in **Early China studies**, **Greek and Roman Classics**, **Assyriology**, and **Byzantine Studies**.

- Site: <https://news.wenxuanxu.uk>
- Main site: <https://www.wenxuanxu.uk>
- Feed: [`feed.xml`](feed.xml)
- Data index: [`data/manifest.json`](data/manifest.json)

The daily scan collects metadata from journals, indexes, repositories and scholarly feeds, normalises and de-duplicates it, and writes weekly and monthly reports. The site reads the JSON directly in the browser; there is no database, no framework and no build step.

## How it works

```
sources.json ──► adapters ──► normalise ──► merge/dedupe ──► month buckets
                                                               │
                                     ┌─────────────────────────┴──────────┐
                                     ▼                                    ▼
                              weekly/monthly reports                 feed.xml
                                     │                                    │
                                     └────────────► manifest.json ◄───────┘
                                                         │
                                                    static site
```

1. **Collect.** Each enabled source is queried through its best interface:
   - `crossref` — journal ISSNs, articles and reviews.
   - `openalex` — books, chapters, dissertations, multilingual title/abstract searches.
   - `hal` — French scholarship.
   - `rss` — feeds (e.g. 先秦史研究室).
   - `html-table`, `html-cards`, `html-links` — small curated listings (e.g. 复旦大学出土文献与古文字研究中心, BMCR).
2. **Normalise.** One item shape for every record: stable ID, title, authors, type, fields, language, venue, DOI/URL, publication date, `firstSeen`, summary, source IDs, score.
3. **Merge.** DOI-first identity, then URL/title hash. Duplicates are merged; the earliest publication date and first observation are kept.
4. **Report.** Items are bucketed by ISO week and calendar month. Reports contain bilingual leads, counts by field/language/type, highlights and field sections.
5. **Publish.** `scripts/run.mjs` writes `data/` and `feed.xml`; GitHub Actions commits them only when content changes.

Writes are content-stable: items have no mutable `updated` timestamp, month files use the newest `firstSeen`, and reports are only rewritten when their stable content changes. This avoids daily empty commits.

## Review queue for seven journals

Seven journals are **not** auto-published by the daily scan: *Early China*, *Harvard Journal of Asiatic Studies*, *Asia Major*, *Antiquity*, *JAOS*, *Artibus Asiae*, *T'oung Pao*. They are scanned hourly by the BnKnChronicle worker, pushed to Telegram as multiple-choice items (刊發／不刊發, 存目／忽略), and only approved items land here:

- **刊發** writes a normalised item into `data/items/YYYY-MM.json` (and touches `data/manifest.json`) through the GitHub Contents API. Because that push uses a PAT, `pages.yml` deploys the change immediately.
- **存目** writes a full citation into `BnKnLibrary` under the `inbox` category (新到 · 待整理).
- Choosing both records the authors in `data/scholars.json`; every scan also checks those scholars for new work via OpenAlex.

The three journals previously listed as `crossref` sources (Early China, T'oung Pao, JAOS) are set to `enabled: false` in `data/sources.json` so the daily digest never bypasses the queue. The worker needs a `NEWS_GH_TOKEN` secret (fine-grained PAT, this repository, Contents read/write); without it the queue still works in Telegram but cannot publish.

### Approval-only display

Everything on the public site is gated by a per-item `visible: true` flag:

- The daily digest still crawls and commits, but new items arrive **without** `visible`, so they stay invisible on the site, in weekly/monthly reports, in the RSS feed and in the home stats.
- The BnKnChronicle worker pushes a daily batch of hidden items (50 max, 08:05/08:35 Beijing time) with 顯現／略過 buttons. 顯現 writes `visible: true` into the month file; 略過 leaves it hidden and stops re-pushing it. Unreviewed items carry over and the next day's batch tops the pending pool back up to 50.
- Reports, feed and manifest stats are rebuilt from visible items only (`scripts/lib/reports.mjs`, `feed.mjs`, `store.mjs`). Nothing is deleted—hidden items remain in `data/items/`.

```json
// data/scholars.json
{ "version": 1, "updated": "2026-12-07",
  "scholars": [{ "id": "sch-…", "name": "…", "aliases": [], "fields": ["early-china"],
    "firstSeen": "2026-12-07", "lastSeen": "2026-12-07",
    "items": [{ "id": "nw-…", "title": "…", "year": "2026", "type": "article", "venue": "…", "addedAt": "2026-12-07" }] }] }
```

## Repository layout

```
index.html                 latest stream, stats, current weekly card
weekly.html monthly.html   report archives by year
report.html?type=&id=      single weekly/monthly report
sources.html               source registry
about.html 404.html
assets/css/site.css        flat editorial theme, dark/light
assets/js/i18n.js          EN / Traditional Chinese strings
assets/js/site.js          data loading and rendering
assets/favicon/            icon set shared with the main site
data/sources.json          field definitions + source registry
data/items/YYYY-MM.json    item buckets by month
data/reports/weekly/       YYYY-Www.json snapshots
data/reports/monthly/      YYYY-MM.json snapshots
data/manifest.json         counts, month index, report index
data/scholars.json         review-queue scholar registry (written by the bot)
feed.xml                   RSS 2.0, latest 80 items
scripts/                   ingestion, reporting, local server
tests/                     unit tests (node:test)
.github/workflows/         daily digest workflow
CNAME                      news.wenxuanxu.uk
```

## Data schema

An item:

```json
{
  "id": "doi:10.1017/s0009840x26103874",
  "title": "A Guide to Roman Towns in Britain",
  "authors": ["Sadie Watson"],
  "type": "review",
  "fields": ["classics"],
  "language": "en",
  "languages": ["en"],
  "venue": "The Classical Review",
  "publisher": "Cambridge University Press (CUP)",
  "url": "https://doi.org/10.1017/s0009840x26103874",
  "doi": "10.1017/s0009840x26103874",
  "published": "2026-11-30",
  "firstSeen": "2026-11-30T17:41:44.270Z",
  "summary": "",
  "tags": ["journal"],
  "sourceIds": ["classical-review"],
  "weight": 3,
  "score": 56
}
```

A month file:

```json
{ "month": "2026-11", "updated": "2026-11-30T17:41:44.270Z", "count": 119, "items": [] }
```

A report:

```json
{
  "id": "2026-W48",
  "type": "weekly",
  "period": "2026-W48",
  "range": { "start": "2026-11-23", "end": "2026-11-29" },
  "generated": "2026-11-30T17:41:44.270Z",
  "count": 47,
  "counts": { "byField": {}, "byLanguage": {}, "byType": {} },
  "lead": { "en": "…", "zh": "…" },
  "summary": null,
  "highlights": [],
  "sections": []
}
```

`summary` is filled only when an optional summariser is configured. `generated` and `summary` are excluded when deciding whether a report has changed.

## Local commands

Requires Node 20 or newer. No `npm install` is needed.

```bash
node scripts/run.mjs              # scan, merge, reports, feed, manifest
node scripts/sniff.mjs            # scan only
node scripts/report.mjs           # rebuild reports/feed from stored items
node scripts/check-sources.mjs    # validate sources without writing
node scripts/serve.mjs            # preview at http://localhost:4173
node --test                       # unit tests
```

Useful flags and environment variables:

```bash
node scripts/sniff.mjs --only=early-china,bmcr --dry-run
node scripts/check-sources.mjs --field=assyriology
PORT=5000 node scripts/serve.mjs

CONTACT_EMAIL=bunkenjo@gmail.com   # Crossref/OpenAlex polite pool
OPENALEX_API_KEY=...               # optional, raises OpenAlex limits
SNIFF_DELAY_MS=150                 # delay between requests
OPENAI_API_KEY=...                 # enables optional report summaries
OPENAI_BASE_URL=...                # OpenAI-compatible endpoint
OPENAI_MODEL=...                   # model name
```

## Adding a source

Append an object to `sources` in [`data/sources.json`](data/sources.json). Minimal examples:

```json
{
  "id": "toung-pao",
  "name": "T'oung Pao",
  "field": "early-china",
  "language": "en",
  "type": "crossref",
  "issn": "0082-5433",
  "defaultType": "article",
  "lookbackDays": 365,
  "weight": 3,
  "enabled": true
}
```

```json
{
  "id": "oa-de-classics",
  "name": "OpenAlex · German Classics",
  "field": "classics",
  "language": "de",
  "type": "openalex",
  "query": "klassische Philologie",
  "searchMode": "title_abstract",
  "lookbackDays": 365,
  "perPage": 10,
  "weight": 2,
  "enabled": true
}
```

For HTML listings, `html-table` takes `titleCell`/`dateCell`; `html-cards` takes `blockSplit`, `linkPattern`, `datePattern`; `html-links` takes `linkPattern`, optional `titlePattern`, and `datePattern`. Undated entries are skipped. Run `node scripts/check-sources.mjs --only=<id>` before enabling a new source.

Sources publishing preprints, generic repository copies or machine-generated content are excluded through blocklists in `scripts/lib/adapters.mjs`.

## Deployment

1. Push this folder as its own repository.
2. In **Settings → Pages**, set **Source** to *GitHub Actions*. `.github/workflows/pages.yml` publishes the site (pages, assets and `data/`) on every push to `main`; server-side folders such as `scripts/` are not exposed.
3. The included `CNAME` points the site at `news.wenxuanxu.uk`; the DNS record is a `CNAME` for `news` to `<owner>.github.io`. Enable **Enforce HTTPS** once the certificate is approved.
4. Enable Actions. `.github/workflows/digest.yml` runs daily at `21:30 UTC`, executes the tests, scans sources, commits only changed `data/` and `feed.xml` files, and redeploys Pages (commits made with `GITHUB_TOKEN` do not trigger other workflows).

Optional repository secrets: `CONTACT_EMAIL`, `OPENALEX_API_KEY`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`.

## Design notes

The plaque, icon and palette follow the main site at a plainer register: local serif and mono faces, one accent colour, one colour per field, dark and light themes, English and Traditional Chinese. There are no external fonts, trackers or cookies. Metadata is linked, never mirrored.
