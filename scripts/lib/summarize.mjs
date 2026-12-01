export function summarizerEnabled() {
  return Boolean(process.env.OPENAI_API_KEY);
}

function cleanJson(text) {
  const raw = String(text ?? '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse(fenced ? fenced[1] : raw);
}

async function callModel(messages, body) {
  const base = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const request = {
    model,
    temperature: 0.2,
    messages,
    ...body,
  };
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`Summarizer HTTP ${response.status}: ${detail.slice(0, 200)}`);
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  return { content, model };
}

export async function summarizeReport(report, sources) {
  if (!summarizerEnabled() || !report || report.count < 3) return null;

  const items = [];
  for (const section of report.sections || []) {
    for (const item of section.items || []) {
      if (items.length >= 40) break;
      items.push({
        field: section.title?.en || section.field,
        title: item.title,
        authors: (item.authors || []).slice(0, 4).join(', '),
        venue: item.venue,
        type: item.type,
        language: item.language,
      });
    }
  }
  if (items.length < 3) return null;

  const messages = [
    {
      role: 'system',
      content: [
        "You are the editor of Wenxuan Xu's Academic News, a digest covering Early China, Greek and Roman Classics, and Assyriology.",
        'Write a compact editorial note that helps a scholar decide what to read first.',
        'Use only the supplied metadata. Never invent findings, arguments, or facts that are not present.',
        'Mention at most three notable items by a short title.',
        'Write 2–3 sentences in English and 2–3 sentences in Traditional Chinese (繁體中文).',
        'Return strict JSON with exactly two string fields: {"en": "...", "zh": "..."}',
      ].join(' '),
    },
    {
      role: 'user',
      content: JSON.stringify({
        period: report.id,
        kind: report.type,
        fields: (sources.fields || []).map((field) => field.en),
        items,
      }),
    },
  ];

  let result;
  try {
    result = await callModel(messages, { response_format: { type: 'json_object' } });
  } catch (error) {
    if (error.status === 400) {
      result = await callModel(messages, {});
    } else {
      throw error;
    }
  }

  const parsed = cleanJson(result.content);
  const en = String(parsed.en || '').trim();
  const zh = String(parsed.zh || '').trim();
  if (!en || !zh) return null;
  return {
    en: en.slice(0, 1400),
    zh: zh.slice(0, 1400),
    model: result.model,
  };
}
