import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';
import { loadConfig, resolveProjectId } from '../config.js';
import { apiFetch } from '../api.js';

export async function envPullCommand(projectArg, opts) {
  const cfg = loadConfig();
  const id = resolveProjectId(projectArg, cfg);
  const data = await apiFetch(`projects/${id}/env`, { opts });
  const files = data.files || {};

  if (opts.out) {
    const root = path.resolve(opts.out);
    for (const [filePath, content] of Object.entries(files)) {
      const dir = path.resolve(root, filePath === "./" || filePath === "." ? "." : filePath);
      if (dir !== root && !dir.startsWith(root + path.sep)) {
        throw new Error(`Refusing unsafe file path returned by server: ${filePath}`);
      }
      fs.mkdirSync(dir, { recursive: true });
      const target = path.join(dir, ".env");
      fs.writeFileSync(target, content, { mode: 0o600 });
      console.log(pc.green(`Wrote ${target}`));
    }
    return;
  }

  for (const [filePath, content] of Object.entries(files)) {
    console.log(pc.bold(`# file_path: ${filePath}`));
    console.log(content);
    console.log('');
  }
  if (!Object.keys(files).length) {
    console.log(pc.dim('(no env files stored for this project)'));
  }
}

export async function envPushCommand(projectArg, localPath, opts) {
  const cfg = loadConfig();
  const id = resolveProjectId(projectArg, cfg);
  const file = localPath || '.env';
  if (!fs.existsSync(file)) {
    throw new Error(`Local file not found: ${file}`);
  }
  const content = fs.readFileSync(file, 'utf8');
  const filePath = opts.filePath || './';
  const data = await apiFetch(`projects/${id}/env`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_path: filePath, content }),
    opts,
  });
  console.log(pc.green(data.message || 'env updated'));
}
