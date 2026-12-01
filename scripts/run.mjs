import { buildDigest } from './report.mjs';
import { sniff } from './sniff.mjs';
import { readAllItems, readManifest, writeManifest } from './lib/store.mjs';

const started = Date.now();
const now = new Date();

console.log(`Wenxuan Xu's Academic News — ingest ${now.toISOString()}`);
console.log('\n1. Sniffing sources');

const sniffResult = await sniff({ now, write: true, verbose: true });

console.log('\n2. Building digests');
const digest = await buildDigest({ now, verbose: true });

const dataChanged = (sniffResult.store?.written?.length || 0) > 0;
const reportsChanged = digest.changedReports.length > 0;
const changed = dataChanged || reportsChanged || digest.feedChanged;

const previous = await readManifest();
let manifestWritten = false;

if (changed || !previous) {
  const items = await readAllItems();
  const runLog = {
    date: now.toISOString(),
    added: sniffResult.store?.added || 0,
    total: items.length,
    sourcesOk: sniffResult.ok,
    sourcesFailed: sniffResult.failed,
    errors: sniffResult.results
      .filter((entry) => entry.error)
      .slice(0, 12)
      .map((entry) => ({ source: entry.id, message: entry.error })),
  };

  await writeManifest({
    items,
    sources: sniffResult.sources,
    reports: digest.entries,
    runLog,
    nowISO: now.toISOString(),
  });
  manifestWritten = true;
}

const summary = {
  fetched: sniffResult.fetched,
  unique: sniffResult.unique,
  added: sniffResult.store?.added || 0,
  total: sniffResult.store?.total || 0,
  sourcesOk: sniffResult.ok,
  sourcesFailed: sniffResult.failed,
  monthsWritten: sniffResult.store?.written || [],
  weeklyReports: digest.entries.weekly.length,
  monthlyReports: digest.entries.monthly.length,
  reportsChanged: digest.changedReports.map((report) => `${report.type}/${report.id}`),
  summaries: digest.summaries,
  feedChanged: digest.feedChanged,
  manifestWritten,
  changed,
  elapsedMs: Date.now() - started,
};

console.log('\n3. Summary');
console.log(JSON.stringify(summary, null, 2));

if (sniffResult.ok === 0 && sniffResult.failed > 0) {
  console.error('\nAll sources failed; leaving the existing site untouched.');
  process.exitCode = 1;
}
