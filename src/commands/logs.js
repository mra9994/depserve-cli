import { loadConfig, resolveProjectId } from '../config.js';
import { warnInsecure } from '../util.js';
import { apiFetch, readSSE } from '../api.js';
import pc from 'picocolors';

export async function logsCommand(projectArg, opts) {
  const cfg = loadConfig();
  const id = resolveProjectId(projectArg, cfg);
  warnInsecure(opts);

  const res = await apiFetch(`projects/${id}/logs/stream`, {
    headers: { Accept: "text/event-stream" },
    opts: { ...opts, timeoutMs: 24 * 60 * 60 * 1000 },
    raw: true,
  }).catch((err) => {
    throw new Error(`Could not connect to ${cfg.apiUrl}: ${err.message}`);
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Logs failed (${res.status}): ${text}`);
  }

  console.log(pc.dim(`Streaming logs for project ${id} (Ctrl+C to stop)…`));
  await readSSE(res, (event, data) => {
    const printable = data.replace(/\\n/g, '\n');
    if (event === 'error') console.error(pc.red(printable));
    else process.stdout.write(printable.endsWith('\n') ? printable : printable + '\n');
  });
}
