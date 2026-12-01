import { createContext, fetchSource } from './lib/adapters.mjs';
import { Limiter } from './lib/http.mjs';
import { dedupeAndMerge } from './lib/normalize.mjs';
import { mergeItemsIntoStore, readSources } from './lib/store.mjs';

function parseOnly(argv) {
  const arg = argv.find((value) => value.startsWith('--only='));
  if (!arg) return null;
  return arg.slice('--only='.length).split(',').map((value) => value.trim()).filter(Boolean);
}

export async function sniff(options = {}) {
  const {
    now = new Date(),
    write = true,
    only = null,
    verbose = true,
  } = options;

  const sources = await readSources();
  const enabled = (sources.sources || []).filter((source) => source.enabled !== false && (!only || only.includes(source.id)));
  const limiter = new Limiter(Number(process.env.SNIFF_DELAY_MS || 150));
  const ctx = createContext({ now, limiter });

  const results = [];
  const collected = [];
  let ok = 0;
  let failed = 0;

  for (const source of enabled) {
    const started = Date.now();
    try {
      const items = await fetchSource(source, ctx);
      collected.push(...items);
      ok += 1;
      results.push({ id: source.id, name: source.name, field: source.field, count: items.length, ms: Date.now() - started });
      if (verbose) console.log(`  ok   ${source.id.padEnd(28)} ${String(items.length).padStart(3)}`);
    } catch (error) {
      failed += 1;
      results.push({ id: source.id, name: source.name, field: source.field, count: 0, error: error.message });
      if (verbose) console.warn(`  fail ${source.id.padEnd(28)} ${error.message}`);
    }
  }

  const deduped = dedupeAndMerge(collected);
  const store = write ? await mergeItemsIntoStore(deduped, ctx.nowISO) : null;

  return {
    now,
    sources,
    results,
    ok,
    failed,
    fetched: collected.length,
    unique: deduped.length,
    store,
  };
}

const invokedDirectly = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/scripts/sniff.mjs');
if (invokedDirectly) {
  const only = parseOnly(process.argv.slice(2));
  const dryRun = process.argv.includes('--dry-run');
  console.log(`Sniffing ${only ? only.join(', ') : 'all enabled sources'}…`);
  const result = await sniff({ only, write: !dryRun, verbose: true });
  console.log('\nSummary');
  console.log(JSON.stringify({
    fetched: result.fetched,
    unique: result.unique,
    ok: result.ok,
    failed: result.failed,
    added: result.store?.added ?? 0,
    writtenMonths: result.store?.written ?? [],
    errors: result.results.filter((entry) => entry.error),
  }, null, 2));
  if (result.ok === 0) process.exitCode = 1;
}
