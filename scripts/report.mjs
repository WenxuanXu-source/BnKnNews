import { writeFeed } from './lib/feed.mjs';
import { attachSummary, writeReports } from './lib/reports.mjs';
import { readAllItems, readSources } from './lib/store.mjs';
import { summarizeReport, summarizerEnabled } from './lib/summarize.mjs';

export async function buildDigest(options = {}) {
  const { now = new Date(), verbose = true } = options;
  const sources = await readSources();
  const items = await readAllItems();

  const { entries, changedReports } = await writeReports(items, sources, now);

  let summaries = 0;
  const summaryErrors = [];
  if (summarizerEnabled()) {
    for (const report of changedReports) {
      try {
        const summary = await summarizeReport(report, sources);
        if (summary && await attachSummary(report, summary)) {
          summaries += 1;
          if (verbose) console.log(`  summary ${report.type}/${report.id}`);
        }
      } catch (error) {
        summaryErrors.push({ report: `${report.type}/${report.id}`, error: error.message });
        if (verbose) console.warn(`  summary failed ${report.type}/${report.id}: ${error.message}`);
      }
    }
  }

  const feedChanged = await writeFeed(items, sources, now);

  return {
    items,
    sources,
    entries,
    changedReports,
    summaries,
    summaryErrors,
    feedChanged,
  };
}

const invokedDirectly = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/scripts/report.mjs');
if (invokedDirectly) {
  console.log('Rebuilding weekly and monthly digests…');
  const result = await buildDigest({ verbose: true });
  console.log('\nSummary');
  console.log(JSON.stringify({
    items: result.items.length,
    weekly: result.entries.weekly.length,
    monthly: result.entries.monthly.length,
    changed: result.changedReports.map((report) => `${report.type}/${report.id}`),
    summaries: result.summaries,
    feedChanged: result.feedChanged,
  }, null, 2));
}
