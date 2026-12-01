import { sleep } from './util.mjs';

export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'bunkenjo@gmail.com';

export const USER_AGENT = `BnKnNews/1.0 (+https://news.wenxuanxu.uk; mailto:${CONTACT_EMAIL})`;

export class Limiter {
  constructor(delayMs = 150) {
    this.delayMs = delayMs;
    this.last = 0;
  }

  async wait() {
    const now = Date.now();
    const remaining = this.last + this.delayMs - now;
    if (remaining > 0) await sleep(remaining);
    this.last = Date.now();
  }
}

export async function fetchText(url, options = {}) {
  const {
    timeout = 25000,
    retries = 2,
    accept = '*/*',
    headers = {},
  } = options;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        headers: {
          'user-agent': USER_AGENT,
          accept,
          'accept-language': 'en,zh-Hant;q=0.9,zh;q=0.8,de;q=0.7,fr;q=0.7,ja;q=0.6,it;q=0.6',
          ...headers,
        },
        signal: AbortSignal.timeout(timeout),
      });

      if (response.status === 429 || response.status >= 500) {
        throw new Error(`HTTP ${response.status}`);
      }
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      if (error.status && error.status < 500 && error.status !== 429) break;
      if (attempt < retries) await sleep(700 * (attempt + 1));
    }
  }
  throw lastError;
}

export async function fetchJSON(url, options = {}) {
  const text = await fetchText(url, { ...options, accept: 'application/json' });
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON from ${url}: ${text.slice(0, 120)}`);
  }
}
