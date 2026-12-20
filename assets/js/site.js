import {
  applyStatic,
  dayNumber,
  fieldName,
  formatDate,
  formatRange,
  getLang,
  languageLabel,
  monthShort,
  reportTitle,
  setLang,
  t,
  typeName,
  weekTitle,
} from './i18n.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const FIELDS = ['early-china', 'classics', 'assyriology', 'byzantine'];
const PAGE_SIZE = 30;

const store = {
  manifest: null,
  homeItems: null,
  weekReport: null,
  report: null,
  reportMeta: null,
  sources: null,
  archiveKind: null,
};

const view = { field: 'all', query: '', limit: PAGE_SIZE };

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeHref(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? esc(parsed.href) : '';
  } catch {
    return '';
  }
}

async function fetchJSON(path) {
  const response = await fetch(path, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

function number(value) {
  const n = Number(value) || 0;
  try {
    return new Intl.NumberFormat(getLang() === 'zh' ? 'zh-Hant-HK' : 'en-GB').format(n);
  } catch {
    return String(n);
  }
}

function byNewest(a, b) {
  if (a.published !== b.published) return a.published < b.published ? 1 : -1;
  return (b.score || 0) - (a.score || 0);
}

function pluralItems(count) {
  return `${number(count)} ${t('latest.items')}`;
}

/* Header controls ---------------------------------------------------------- */

function wireToggles() {
  $('[data-lang-toggle]')?.addEventListener('click', () => {
    setLang(getLang() === 'zh' ? 'en' : 'zh');
    applyStatic();
    refresh();
  });

  $('[data-theme-toggle]')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('wxnews-theme', next);
    } catch {
      /* storage may be unavailable */
    }
    renderThemeIcon();
  });

  renderThemeIcon();
}

function renderThemeIcon() {
  const button = $('[data-theme-toggle]');
  if (!button) return;
  const light = document.documentElement.dataset.theme === 'light';
  button.innerHTML = light
    ? '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z"/></svg>'
    : '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
}

function setYear() {
  $$('[data-year]').forEach((element) => {
    element.textContent = String(new Date().getFullYear());
  });
}

function refresh() {
  const page = document.body.dataset.page;
  if (page === 'home' && store.manifest) {
    renderStats();
    renderFilters();
    renderWeekCard();
    renderItems();
  } else if (page === 'archive' && store.manifest) {
    renderArchive();
  } else if (page === 'report') {
    renderReport();
  } else if (page === 'sources' && store.sources) {
    renderSources();
  }
}

/* Home --------------------------------------------------------------------- */

async function initHome() {
  const manifest = await fetchJSON('data/manifest.json');
  store.manifest = manifest;

  renderStats();
  wireHomeControls();
  renderWeekCard();

  await loadHomeItems(manifest);
  renderFilters();
  renderItems();
}

async function loadHomeItems(manifest) {
  const months = (manifest.months || []).slice(0, 12);
  const payloads = await Promise.all(months.map((month) => fetchJSON(month.path).catch(() => null)));
  const seen = new Map();
  for (const payload of payloads) {
    for (const item of payload?.items || []) {
      if (item.visible !== true) continue;
      if (!seen.has(item.id)) seen.set(item.id, item);
    }
  }
  store.homeItems = [...seen.values()].sort(byNewest);
}

function renderStats() {
  const stats = store.manifest?.stats || {};
  const date = store.manifest?.updated;
  $$('[data-stat]').forEach((element) => {
    const key = element.dataset.stat;
    const value = key === 'sources' ? stats.sourcesEnabled : stats[key];
    element.textContent = number(value);
  });
  const updated = $('[data-updated]');
  if (updated) {
    updated.textContent = date ? `${t('latest.updated')}: ${formatDate(date)}` : '';
  }
}

function renderFilters() {
  const container = $('#filters');
  if (!container) return;
  const stats = store.manifest?.stats || {};
  const items = store.homeItems || [];
  const counts = items.length
    ? Object.fromEntries(FIELDS.map((field) => [field, items.filter((item) => (item.fields || []).includes(field)).length]))
    : stats.byField || {};
  const total = items.length || stats.total || 0;

  const all = `<button type="button" class="filter" data-field="all" aria-pressed="${view.field === 'all'}">${t('latest.all')} <span class="n">${number(total)}</span></button>`;
  const buttons = FIELDS.map((field) => `
    <button type="button" class="filter" data-field="${field}" aria-pressed="${view.field === field}">
      <span class="field-dot ${field}" aria-hidden="true"></span>${fieldName(field, true)}
      <span class="n">${number(counts[field] || 0)}</span>
    </button>`).join('');

  container.innerHTML = all + buttons;
  container.querySelectorAll('.filter').forEach((button) => {
    button.addEventListener('click', () => {
      view.field = button.dataset.field;
      view.limit = PAGE_SIZE;
      renderFilters();
      renderItems();
    });
  });
}

function wireHomeControls() {
  const search = $('#search');
  if (search) {
    let timer = 0;
    search.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        view.query = search.value.trim().toLowerCase();
        view.limit = PAGE_SIZE;
        renderItems();
      }, 120);
    });
  }

  $('#load-more')?.addEventListener('click', () => {
    view.limit += PAGE_SIZE;
    renderItems();
  });
}

function filteredItems() {
  const items = store.homeItems || [];
  const query = view.query;
  return items.filter((item) => {
    if (view.field !== 'all' && !(item.fields || []).includes(view.field)) return false;
    if (!query) return true;
    const haystack = [
      item.title,
      (item.authors || []).join(' '),
      item.venue,
      item.doi,
      ...(item.tags || []),
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  });
}

function renderItems() {
  const list = $('#latest-list');
  if (!list) return;

  const items = filteredItems();
  const shown = items.slice(0, view.limit);

  if (!items.length) {
    list.innerHTML = `<div class="empty">${t('latest.empty')}</div>`;
  } else {
    list.innerHTML = shown.map(itemHtml).join('');
  }

  const more = $('#load-more');
  if (more) more.hidden = items.length <= shown.length;

  const count = $('[data-result-count]');
  if (count) count.textContent = items.length ? pluralItems(items.length) : '';
}

function itemHtml(item) {
  const href = safeHref(item.url);
  const title = href
    ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a>`
    : esc(item.title);

  const fields = (item.fields || []).filter((field) => FIELDS.includes(field));
  const primary = fields[0] || FIELDS.find((field) => field === 'early-china');
  const fieldLabel = fields.length
    ? fields.map((field) => fieldName(field, true)).join(' · ')
    : t('field.early-china.short');

  const type = typeName(item.type);
  const lang = item.language ? languageLabel(item.language) : '';

  const authors = (item.authors || []).filter(Boolean);
  let byline = '';
  if (authors.length) {
    const shownAuthors = authors.slice(0, 3).join(', ');
    byline = authors.length > 3 ? `${shownAuthors} ${getLang() === 'zh' ? '等' : 'et al.'}` : shownAuthors;
  }
  const venue = item.venue ? `<span class="venue">${esc(item.venue)}</span>` : '';
  const bylineHtml = [byline, venue].filter(Boolean).join(' · ');

  const date = item.published || '';
  const arrow = href
    ? `<a class="item-link" href="${href}" target="_blank" rel="noopener noreferrer" aria-label="Open">↗</a>`
    : '<span class="item-link" aria-hidden="true"></span>';

  return `
    <article class="item">
      <time class="item-date" datetime="${esc(date)}" title="${esc(formatDate(date))}">
        <span class="d">${esc(dayNumber(date))}</span>
        <span class="m">${esc(monthShort(date))}</span>
      </time>
      <div class="item-main">
        <div class="item-meta">
          <span class="field"><span class="field-dot ${esc(primary)}" aria-hidden="true"></span>${esc(fieldLabel)}</span>
          <span class="sep" aria-hidden="true"></span>
          <span>${esc(type)}</span>
          ${lang ? `<span class="sep" aria-hidden="true"></span><span>${esc(lang)}</span>` : ''}
        </div>
        <h3 class="item-title">${title}</h3>
        ${bylineHtml ? `<p class="item-byline">${bylineHtml}</p>` : ''}
        ${item.summary ? `<p class="item-summary">${esc(item.summary)}</p>` : ''}
      </div>
      ${arrow}
    </article>`;
}

function renderWeekCard() {
  const container = $('#week-card');
  if (!container) return;

  const entries = store.manifest?.reports?.weekly || [];
  const entry = entries.find((candidate) => candidate.count > 0) || entries[0];

  if (!entry) {
    container.hidden = true;
    return;
  }

  if (!store.weekReport || store.weekReport.id !== entry.id) {
    container.hidden = false;
    container.innerHTML = `<div class="empty">${t('latest.loading')}</div>`;
    fetchJSON(entry.path)
      .then((report) => {
        store.weekReport = report;
        renderWeekCard();
      })
      .catch(() => {
        container.hidden = true;
      });
    return;
  }

  const report = store.weekReport;
  const counts = report.counts?.byField || {};
  const max = Math.max(1, ...FIELDS.map((field) => counts[field] || 0));
  const bars = FIELDS.map((field) => {
    const n = counts[field] || 0;
    const width = Math.round((n / max) * 100);
    return `
      <div class="field-bar ${field}">
        <span>${esc(fieldName(field, true))}</span>
        <span class="track"><span class="fill" style="width:${width}%"></span></span>
        <span class="n">${number(n)}</span>
      </div>`;
  }).join('');

  container.hidden = false;
  container.innerHTML = `
    <div class="week-card-head">
      <div>
        <p class="label">${t('latest.weekLabel')}</p>
        <h2>${esc(weekTitle(report.id))}</h2>
      </div>
      <span class="range">${esc(formatRange(report.range.start, report.range.end))}</span>
    </div>
    <div class="week-card-body">
      <div class="lead">
        <p>${esc(report.lead?.[getLang()] || report.lead?.en || '')}</p>
        <p style="margin-top:12px"><a class="link-arrow" href="report.html?type=weekly&amp;id=${encodeURIComponent(report.id)}">${t('latest.viewReport')} →</a></p>
      </div>
      <div class="field-bars">${bars}</div>
    </div>`;
}

/* Archives ------------------------------------------------------------------ */

async function initArchive(kind) {
  store.archiveKind = kind;
  store.manifest = await fetchJSON('data/manifest.json');
  renderArchive();
}

function renderArchive() {
  const root = $('#archive-root');
  if (!root) return;

  const kind = store.archiveKind;
  const entries = store.manifest?.reports?.[kind] || [];

  if (!entries.length) {
    root.innerHTML = `<div class="empty">${t('archive.empty')}</div>`;
    return;
  }

  const years = new Map();
  for (const entry of entries) {
    const year = String(entry.start || entry.id).slice(0, 4);
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(entry);
  }

  root.innerHTML = [...years.entries()]
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([year, list]) => `
      <section class="archive-year">
        <h2>${esc(year)}</h2>
        <div class="report-grid">
          ${list.map((entry) => reportCard(entry, kind)).join('')}
        </div>
      </section>`)
    .join('');
}

function reportCard(entry, kind) {
  const counts = entry.counts?.byField || {};
  const bars = FIELDS.filter((field) => counts[field]).map((field) => (
    `<span class="${field}" style="flex-grow:${counts[field]}"></span>`
  )).join('') || '<span></span>';

  return `
    <a class="report-card${entry.count ? '' : ' empty-report'}" href="report.html?type=${kind}&amp;id=${encodeURIComponent(entry.id)}">
      <span class="kind">${esc(kind === 'weekly' ? t('report.weekly') : t('report.monthly'))}</span>
      <h3>${esc(reportTitle(kind, entry.id))}</h3>
      <span class="range">${esc(formatRange(entry.start, entry.end))}</span>
      <div class="mini-bars" aria-hidden="true">${bars}</div>
      <span class="count">${pluralItems(entry.count)}</span>
    </a>`;
}

/* Report ------------------------------------------------------------------- */

async function initReport() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get('type') === 'monthly' ? 'monthly' : 'weekly';
  const id = params.get('id') || '';
  const pattern = type === 'weekly' ? /^\d{4}-W\d{2}$/ : /^\d{4}-\d{2}$/;

  store.reportMeta = { type, id };
  const root = $('#report-root');
  if (!root) return;

  if (!pattern.test(id)) {
    root.innerHTML = errorPanel(t('report.notFound'));
    return;
  }

  store.manifest = await fetchJSON('data/manifest.json').catch(() => null);

  try {
    store.report = await fetchJSON(`data/reports/${type}/${id}.json`);
  } catch {
    store.report = null;
  }

  renderReport();
}

function errorPanel(message) {
  return `
    <div class="page-head">
      <p class="eyebrow">${t('report.weekly')}</p>
      <h1>${esc(message)}</h1>
      <p><a class="link-arrow" href="weekly.html">← ${t('report.back')}</a></p>
    </div>
    <div class="empty">${t('archive.empty')}</div>`;
}

function renderReport() {
  const root = $('#report-root');
  const { type } = store.reportMeta || {};
  const report = store.report;

  if (!root) return;
  if (!report) {
    root.innerHTML = errorPanel(t('report.notFound'));
    return;
  }

  const title = reportTitle(type, report.id);
  const kind = type === 'monthly' ? t('report.monthly') : t('report.weekly');
  const archive = type === 'monthly' ? 'monthly.html' : 'weekly.html';
  const lang = getLang();

  document.body.dataset.titleEn = `${title} — ${kind} — Wenxuan Xu's Academic News`;
  document.body.dataset.titleZh = `${title} — ${kind} — 文軒學術動態`;

  const counts = report.counts?.byField || {};
  const activeFields = FIELDS.filter((field) => counts[field]).length;
  const generated = report.generated ? formatDate(report.generated) : '';

  const summary = report.summary?.[lang] || report.summary?.en || '';

  const sections = (report.sections || []).map((section) => `
    <section class="report-section">
      <div class="report-section-head">
        <span class="field-dot ${esc(section.field)}" aria-hidden="true"></span>
        <h2>${esc(section.title?.[lang] || section.title?.en || fieldName(section.field))}</h2>
        <span class="n">${pluralItems(section.count)}</span>
        <span class="rule"></span>
      </div>
      <div class="item-list">${(section.items || []).map(itemHtml).join('')}</div>
    </section>`).join('');

  const body = report.count
    ? sections
    : `<div class="empty">${t('report.empty')}</div>`;

  const nav = reportNav(type, report.id);

  root.innerHTML = `
    <header class="report-head">
      <p class="kind">${esc(kind)}</p>
      <h1>${esc(title)}</h1>
      <p class="range">${esc(formatRange(report.range.start, report.range.end))}</p>
      <div class="pills">
        <span class="pill">${esc(pluralItems(report.count))}</span>
        ${activeFields ? `<span class="pill">${esc(`${activeFields} ${lang === 'zh' ? '個領域' : 'fields'}`)}</span>` : ''}
        ${generated ? `<span class="pill">${esc(`${t('report.generated')} ${generated}`)}</span>` : ''}
      </div>
    </header>
    <div class="lead-block">${esc(report.lead?.[lang] || report.lead?.en || '')}</div>
    ${summary ? `
      <aside class="summary-block">
        <p class="label">${esc(t('report.summary'))}</p>
        <p>${esc(summary)}</p>
      </aside>` : ''}
    ${body}
    ${nav}
    <div class="report-actions">
      <a class="btn accent" href="data/reports/${type}/${encodeURIComponent(report.id)}.json" download>${esc(t('report.download'))}</a>
      <a class="btn" href="${archive}">← ${esc(t('report.back'))}</a>
    </div>`;

  document.title = lang === 'zh' ? document.body.dataset.titleZh : document.body.dataset.titleEn;
  $('#canonical')?.setAttribute(
    'href',
    `https://news.wenxuanxu.uk/report.html?type=${type}&id=${encodeURIComponent(report.id)}`,
  );
}

function reportNav(type, id) {
  const entries = store.manifest?.reports?.[type] || [];
  const index = entries.findIndex((entry) => entry.id === id);
  if (index < 0) return '';

  const newer = index > 0 ? entries[index - 1] : null;
  const older = index < entries.length - 1 ? entries[index + 1] : null;
  const link = (entry, direction) => {
    const label = direction === 'newer' ? t('report.newer') : t('report.older');
    return `
      <a class="${direction === 'newer' ? 'prev' : 'next'}" href="report.html?type=${type}&amp;id=${encodeURIComponent(entry.id)}">
        ${direction === 'newer' ? '←' : ''} ${esc(label)}: ${esc(reportTitle(type, entry.id))} ${direction === 'older' ? '→' : ''}
      </a>`;
  };

  return `<nav class="report-nav" aria-label="Report navigation">
    ${newer ? link(newer, 'newer') : '<span></span>'}
    ${older ? link(older, 'older') : '<span></span>'}
  </nav>`;
}

/* Sources ------------------------------------------------------------------ */

async function initSources() {
  store.sources = await fetchJSON('data/sources.json');
  renderSources();
}

function renderSources() {
  const root = $('#sources-root');
  if (!root) return;

  const data = store.sources;
  const fields = data?.fields || [];
  const sources = data?.sources || [];
  const enabled = sources.filter((source) => source.enabled !== false);
  const disabled = sources.filter((source) => source.enabled === false);

  const groups = fields.map((field) => {
    const list = enabled.filter((source) => source.field === field.id);
    if (!list.length) return '';
    return `
      <section class="source-group">
        <h2><span class="field-dot ${esc(field.id)}" aria-hidden="true"></span>${esc(field[getLang()] || field.en)} <span class="mono">${list.length}</span></h2>
        <table class="source-table">
          <thead>
            <tr>
              <th scope="col">${t('sources.col.source')}</th>
              <th scope="col">${t('sources.col.kind')}</th>
              <th scope="col">${t('sources.col.lang')}</th>
              <th scope="col">${t('sources.col.note')}</th>
            </tr>
          </thead>
          <tbody>${list.map(sourceRow).join('')}</tbody>
        </table>
      </section>`;
  }).join('');

  const off = disabled.length
    ? `
      <details class="off-list">
        <summary>${esc(t('sources.off'))} (${disabled.length})</summary>
        <table class="source-table"><tbody>${disabled.map(sourceRow).join('')}</tbody></table>
      </details>`
    : '';

  root.innerHTML = groups + off || `<div class="empty">${t('sources.empty')}</div>`;
}

function sourceRow(source) {
  const href = safeHref(source.homepage);
  const name = href
    ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${esc(source.name)}</a>`
    : esc(source.name);
  const note = source.note || '';

  return `
    <tr>
      <td class="name">${name}</td>
      <td class="kind">${esc(source.type)}</td>
      <td>${esc(languageLabel(source.language))}</td>
      <td class="note">${esc(note)}</td>
    </tr>`;
}

/* Boot --------------------------------------------------------------------- */

function applyUrlPreferences() {
  const params = new URLSearchParams(window.location.search);
  const lang = params.get('lang');
  if (lang === 'zh' || lang === 'en') setLang(lang, false);

  const theme = params.get('theme');
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme;
  }
}

async function init() {
  applyUrlPreferences();
  wireToggles();
  applyStatic();
  setYear();

  const page = document.body.dataset.page;

  try {
    if (page === 'home') await initHome();
    else if (page === 'archive') await initArchive(document.body.dataset.archive);
    else if (page === 'report') await initReport();
    else if (page === 'sources') await initSources();
  } catch (error) {
    console.error(error);
    const target = $('#latest-list') || $('#archive-root') || $('#report-root') || $('#sources-root');
    if (target) target.innerHTML = `<div class="empty">${t('ui.error')}</div>`;
  }
}

init();
