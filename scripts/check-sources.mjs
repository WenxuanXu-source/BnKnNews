import { createContext, fetchSource } from './lib/adapters.mjs';
import { Limiter } from './lib/http.mjs';
import { readSources } from './lib/store.mjs';

const args = process.argv.slice(2);
const onlyArg = args.find((value) => value.startsWith('--only='));
const fieldArg = args.find((value) => value.startsWith('--field='));
const only = onlyArg ? onlyArg.slice(7).split(',').map((value) => value.trim()) : null;
const field = fieldArg ? fieldArg.slice(8).trim() : null;

const data = await readSources();
const sources = (data.sources || []).filter((source) => {
  if (source.enabled === false) return false;
  if (only && !only.includes(source.id)) return false;
  if (field && source.field !== field) return false;
  return true;
});

const limiter = new Limiter(Number(process.env.SNIFF_DELAY_MS || 150));
const ctx = createContext({ now: new Date(), limiter });
let ok = 0;
let failed = 0;

console.log(`Checking ${sources.length} source(s)…\n`);

for (const source of sources) {
  const started = Date.now();
  try {
    const items = await fetchSource(source, ctx);
    ok += 1;
    const sample = items[0] ? ` · ${items[0].title.slice(0, 70)}` : '';
    console.log(`ok   ${source.id.padEnd(28)} ${String(items.length).padStart(3)}  ${Date.now() - started}ms${sample}`);
  } catch (error) {
    failed += 1;
    console.log(`fail ${source.id.padEnd(28)}   —  ${error.message}`);
  }
}

console.log(`\n${ok} ok, ${failed} failed`);
if (ok === 0 && failed > 0) process.exitCode = 1;
