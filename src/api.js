import https from 'node:https';
import { loadConfig } from './config.js';
import { warnInsecure } from './util.js';

export function getAgent(opts) {
  if (!opts?.insecure) return undefined;
  return new https.Agent({ rejectUnauthorized: false });
}

export async function apiFetch(pathname, { method = 'GET', body, headers = {}, opts = {}, raw = false } = {}) {
  warnInsecure(opts);
  const cfg = loadConfig();
  const url = new URL(pathname.replace(/^\//, ''), cfg.apiUrl.endsWith('/') ? cfg.apiUrl : cfg.apiUrl + '/');

  const init = {
    duplex: body && typeof body.pipe === "function" ? "half" : undefined,
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      ...headers,
    },
    body,
  };

  // Node fetch with custom agent for --insecure
  if (opts.insecure && url.protocol === 'https:') {
    init.dispatcher = undefined;
    // undici Agent alternative: use native https via node:https for insecure
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs || 120_000);
  init.signal = controller.signal;

  try {
    let res;
    if (opts.insecure && url.protocol === 'https:') {
      res = await insecureFetch(url, init);
    } else {
      res = await fetch(url, init);
    }
    if (raw) return res;
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { error: text };
    }
    if (!res.ok) {
      const msg = data?.error || res.statusText || 'request failed';
      throw new Error(`${res.status}: ${msg}`);
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out — check the API URL and your network connection');
    }
    if (err.cause?.code === 'ECONNREFUSED' || err.code === 'ECONNREFUSED') {
      throw new Error(`Could not connect to ${cfg.apiUrl} — is DepServe running?`);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function insecureFetch(url, init) {
  const { default: https } = await import('node:https');
  return new Promise((resolve, reject) => {
    const headers = { ...(init.headers || {}) };
    const body = init.body;
    if (body && typeof body === 'string') {
      headers['Content-Length'] = Buffer.byteLength(body);
    }
    const req = https.request(
      url,
      {
        method: init.method || 'GET',
        headers,
        rejectUnauthorized: false,
        signal: init.signal,
      },
      (res) => {
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          statusText: res.statusMessage,
          headers: res.headers,
          body: res,
          text: async () => {
            const chunks = [];
            for await (const chunk of res) chunks.push(chunk);
            return Buffer.concat(chunks).toString("utf8");
          },
        });
      },
    );
    req.on('error', reject);
    if (body) {
      if (typeof body.pipe === 'function') body.pipe(req);
      else req.end(body);
    } else {
      req.end();
    }
  });
}

/** Read SSE stream from a fetch Response and invoke onEvent(event, data). */
export async function readSSE(res, onEvent) {
  if (!res.body) throw new Error('No response body for SSE stream');
  const reader = res.body.getReader ? res.body.getReader() : null;
  if (reader) {
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = consumeSSE(buffer, onEvent);
    }
    return;
  }
  // Node Readable stream fallback
  let buffer = '';
  for await (const chunk of res.body) {
    buffer += chunk.toString();
    buffer = consumeSSE(buffer, onEvent);
  }
}

function consumeSSE(buffer, onEvent) {
  const parts = buffer.split('\n\n');
  const rest = parts.pop() ?? '';
  for (const block of parts) {
    let event = 'message';
    const dataLines = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
    }
    if (dataLines.length) onEvent(event, dataLines.join('\n'));
  }
  return rest;
}
