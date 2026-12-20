const STRINGS = {
  en: {
    'nav.latest': 'Latest',
    'nav.weekly': 'Weekly',
    'nav.monthly': 'Monthly',
    'nav.sources': 'Sources',
    'nav.about': 'About',
    'hero.note': 'A quiet daily scan of new books, articles, reviews, talks and announcements in Early China studies, Greek and Roman Classics, Assyriology, and Byzantine Studies — gathered from journals, repositories and scholarly feeds, then distilled into weekly and monthly reports.',
    'stats.total': 'Items tracked',
    'stats.week': 'This week',
    'stats.month': 'This month',
    'stats.sources': 'Sources',
    'latest.eyebrow': 'Latest',
    'latest.title': 'Recent signals',
    'latest.lead': 'The last twelve months, newest first.',
    'latest.search': 'Search titles, authors, venues',
    'latest.all': 'All',
    'latest.loadMore': 'Load more',
    'latest.empty': 'Nothing matches this filter yet.',
    'latest.archive': 'Weekly archive',
    'latest.week': 'This week',
    'latest.viewReport': 'Open report',
    'latest.items': 'items',
    'latest.updated': 'Last scan',
    'latest.weekLabel': 'Latest weekly report',
    'latest.loading': 'Loading…',
    'archive.weekly.title': 'Weekly reports',
    'archive.weekly.lead': 'A dated snapshot of each ISO week, generated automatically from the daily scan.',
    'archive.monthly.title': 'Monthly reports',
    'archive.monthly.lead': 'A wider view of each month, using the same field-by-field structure.',
    'archive.empty': 'No reports yet. The first digest appears after the next scan.',
    'report.weekly': 'Weekly report',
    'report.monthly': 'Monthly report',
    'report.summary': 'Editor’s note',
    'report.count': 'items',
    'report.download': 'Download JSON',
    'report.newer': 'Newer',
    'report.older': 'Older',
    'report.notFound': 'Report not found.',
    'report.back': 'Back to archive',
    'report.empty': 'No items were recorded in this period.',
    'report.generated': 'Generated',
    'sources.eyebrow': 'Registry',
    'sources.title': 'Sources',
    'sources.lead': 'Journals, indexes, repositories and feeds monitored by the daily scan.',
    'sources.col.source': 'Source',
    'sources.col.kind': 'Kind',
    'sources.col.lang': 'Language',
    'sources.col.note': 'Note',
    'sources.off': 'Paused sources',
    'sources.count': 'sources',
    'sources.empty': 'Source list unavailable.',
    'sources.method': 'method',
    'ui.theme': 'Switch theme',
    'ui.lang': 'Switch language',
    'ui.error': 'Could not load the digest. Please try again later.',
    'field.early-china': 'Early China',
    'field.classics': 'Greek & Roman Classics',
    'field.assyriology': 'Assyriology',
    'field.byzantine': 'Byzantine Studies',
    'field.early-china.short': 'Early China',
    'field.classics.short': 'Classics',
    'field.assyriology.short': 'Assyriology',
    'field.byzantine.short': 'Byzantine',
    'type.article': 'Article',
    'type.review': 'Review',
    'type.book': 'Book',
    'type.chapter': 'Chapter',
    'type.thesis': 'Thesis',
    'type.conference': 'Conference',
    'type.cfp': 'Call for papers',
    'type.news': 'News',
    'type.talk': 'Talk',
    'type.poster': 'Poster',
    'type.preprint': 'Preprint',
    'type.report': 'Report',
    'type.dataset': 'Dataset',
    'type.other': 'Other',
  },
  zh: {
    'nav.latest': '最新',
    'nav.weekly': '週報',
    'nav.monthly': '月報',
    'nav.sources': '來源',
    'nav.about': '關於',
    'hero.note': '每日靜默掃描早期中國研究、希臘羅馬古典學、亞述學與拜占庭學的新書、論文、書評、講座與公告，彙集期刊、資料庫與學術動態，整理為週報與月報。',
    'stats.total': '累計條目',
    'stats.week': '本週',
    'stats.month': '本月',
    'stats.sources': '來源',
    'latest.eyebrow': '最新',
    'latest.title': '近期動態',
    'latest.lead': '近十二個月的動態，按時間倒序排列。',
    'latest.search': '搜尋標題、作者、刊物',
    'latest.all': '全部',
    'latest.loadMore': '載入更多',
    'latest.empty': '暫無符合條件的條目。',
    'latest.archive': '週報存檔',
    'latest.week': '本週',
    'latest.viewReport': '閱讀報告',
    'latest.items': '條',
    'latest.updated': '最近掃描',
    'latest.weekLabel': '最新週報',
    'latest.loading': '載入中…',
    'archive.weekly.title': '週報',
    'archive.weekly.lead': '每週自動生成的研究動態快照，按 ISO 週編排。',
    'archive.monthly.title': '月報',
    'archive.monthly.lead': '以相同欄目結構整理的月度全景。',
    'archive.empty': '暫無報告，首次掃描後將自動生成。',
    'report.weekly': '週報',
    'report.monthly': '月報',
    'report.summary': '編者按',
    'report.count': '條',
    'report.download': '下載 JSON',
    'report.newer': '較新',
    'report.older': '較舊',
    'report.notFound': '找不到該報告。',
    'report.back': '返回存檔',
    'report.empty': '本期暫無收錄。',
    'report.generated': '生成於',
    'sources.eyebrow': '來源清單',
    'sources.title': '資料來源',
    'sources.lead': '每日掃描所監測的期刊、索引、資料庫與消息來源。',
    'sources.col.source': '來源',
    'sources.col.kind': '類型',
    'sources.col.lang': '語言',
    'sources.col.note': '說明',
    'sources.off': '暫停來源',
    'sources.count': '個來源',
    'sources.empty': '暫無法載入來源清單。',
    'sources.method': '方法',
    'ui.theme': '切換主題',
    'ui.lang': '切換語言',
    'ui.error': '暫時無法載入動態，請稍後再試。',
    'field.early-china': '早期中國研究',
    'field.classics': '希臘羅馬古典學',
    'field.assyriology': '亞述學',
    'field.byzantine': '拜占庭學',
    'field.early-china.short': '早期中國',
    'field.classics.short': '古典學',
    'field.assyriology.short': '亞述學',
    'field.byzantine.short': '拜占庭學',
    'type.article': '論文',
    'type.review': '書評',
    'type.book': '專著',
    'type.chapter': '章節',
    'type.thesis': '學位論文',
    'type.conference': '會議',
    'type.cfp': '徵稿',
    'type.news': '動態',
    'type.talk': '講座',
    'type.poster': '海報',
    'type.preprint': '預印本',
    'type.report': '報告',
    'type.dataset': '資料集',
    'type.other': '其他',
  },
};

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getLang() {
  const lang = document.documentElement.dataset.lang;
  return lang === 'zh' ? 'zh' : 'en';
}

export function setLang(lang, persist = true) {
  const next = lang === 'zh' ? 'zh' : 'en';
  document.documentElement.dataset.lang = next;
  document.documentElement.lang = next === 'zh' ? 'zh-Hant' : 'en';
  if (persist) {
    try {
      localStorage.setItem('wxnews-lang', next);
    } catch {
      /* storage may be unavailable */
    }
  }
}

export function t(key, vars) {
  const table = STRINGS[getLang()] || STRINGS.en;
  let value = table[key] ?? STRINGS.en[key] ?? key;
  if (vars) {
    for (const [name, replacement] of Object.entries(vars)) {
      value = value.replaceAll(`{${name}}`, String(replacement));
    }
  }
  return value;
}

export function fieldName(id, short = false) {
  return t(`field.${id}${short ? '.short' : ''}`);
}

export function typeName(type) {
  const key = `type.${type || 'other'}`;
  const value = t(key);
  return value === key ? t('type.other') : value;
}

export function languageLabel(code) {
  return String(code || 'und').toUpperCase();
}

function parts(iso) {
  const [year, month, day] = String(iso).slice(0, 10).split('-').map(Number);
  return { year, month, day };
}

export function monthShort(iso) {
  const { month } = parts(iso);
  if (getLang() === 'zh') return `${month}月`;
  return MONTHS_EN[month - 1] || '';
}

export function dayNumber(iso) {
  return parts(iso).day;
}

export function formatDate(iso) {
  if (!iso) return '';
  const { year, month, day } = parts(iso);
  if (getLang() === 'zh') return `${year}年${month}月${day}日`;
  return `${day} ${MONTHS_EN[month - 1]} ${year}`;
}

export function formatRange(start, end) {
  if (!start || !end) return '';
  const a = parts(start);
  const b = parts(end);
  if (getLang() === 'zh') {
    if (a.year === b.year && a.month === b.month) return `${a.year}年${a.month}月${a.day}–${b.day}日`;
    if (a.year === b.year) return `${a.year}年${a.month}月${a.day}日–${b.month}月${b.day}日`;
    return `${formatDate(start)} – ${formatDate(end)}`;
  }
  if (a.year === b.year && a.month === b.month) return `${a.day}–${b.day} ${MONTHS_EN[a.month - 1]} ${a.year}`;
  if (a.year === b.year) {
    return `${a.day} ${MONTHS_EN[a.month - 1]} – ${b.day} ${MONTHS_EN[b.month - 1]} ${a.year}`;
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function weekTitle(id) {
  const number = Number(String(id).split('-W')[1]);
  if (!Number.isFinite(number)) return id;
  return getLang() === 'zh' ? `第 ${number} 週` : `Week ${number}`;
}

export function monthTitle(id) {
  const [year, month] = String(id).split('-').map(Number);
  if (!year || !month) return id;
  return getLang() === 'zh' ? `${year}年${month}月` : `${MONTHS_EN[month - 1]} ${year}`;
}

export function reportTitle(type, id) {
  return type === 'monthly' ? monthTitle(id) : weekTitle(id);
}

export function applyStatic(root = document) {
  document.documentElement.lang = getLang() === 'zh' ? 'zh-Hant' : 'en';
  root.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-html]').forEach((element) => {
    element.innerHTML = t(element.dataset.i18nHtml);
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((element) => {
    for (const pair of element.dataset.i18nAttr.split(';')) {
      const [attribute, key] = pair.split(':').map((value) => value.trim());
      if (attribute && key) element.setAttribute(attribute, t(key));
    }
  });

  const body = document.body;
  if (body) {
    const title = getLang() === 'zh' ? body.dataset.titleZh : body.dataset.titleEn;
    if (title) document.title = title;
  }

  const langButton = document.querySelector('[data-lang-toggle]');
  if (langButton) {
    langButton.textContent = getLang() === 'zh' ? 'EN' : '繁中';
    langButton.setAttribute('aria-label', getLang() === 'zh' ? 'Switch to English' : '切換至繁體中文');
  }

  const themeButton = document.querySelector('[data-theme-toggle]');
  if (themeButton) themeButton.setAttribute('aria-label', t('ui.theme'));
}
