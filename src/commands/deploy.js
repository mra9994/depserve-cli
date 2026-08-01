import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pc from 'picocolors';
import { loadConfig, resolveProjectId } from '../config.js';
import { warnInsecure } from '../util.js';
import { apiFetch, readSSE } from '../api.js';

export async function deployCommand(projectArg, opts) {
  const cfg = loadConfig();
  const projectId = resolveProjectId(projectArg, cfg);
  warnInsecure(opts);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'depserve-'));
  const archivePath = path.join(tmp, 'app.tar.gz');
  const ref = opts.ref || 'HEAD';
  try {
    console.log(pc.dim(`Creating git archive of ${ref} (tracked files only — respects .gitignore)…`));
    await gitArchive(ref, archivePath);
    const commitSha = await gitRevParse(ref);
    const boundary = '----depserve' + Date.now();
    const fileBuf = fs.readFileSync(archivePath);
    const preamble = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="commit_sha"\r\n\r\n${commitSha}\r\n--${boundary}\r\nContent-Disposition: form-data; name="archive"; filename="app.tar.gz"\r\nContent-Type: application/gzip\r\n\r\n`);
    const closing = Buffer.from(`\r\n--${boundary}--\r\n`);
    const total = preamble.length + fileBuf.length + closing.length;
    let sent = 0;
    const renderProgress = (count) => {
      sent += count;
      const percent = Math.min(100, Math.round((sent / total) * 100));
      const width = 24, filled = Math.round((percent / 100) * width);
      process.stdout.write(`\rUploading [${'#'.repeat(filled)}${'-'.repeat(width - filled)}] ${percent}%`);
    };
    async function* upload() {
      for (const part of [preamble, fileBuf, closing]) {
        for (let offset = 0; offset < part.length; offset += 64 * 1024) {
          const chunk = part.subarray(offset, offset + 64 * 1024);
          renderProgress(chunk.length);
          yield chunk;
        }
      }
    }
    console.log(pc.dim(`Uploading archive (${fileBuf.length} bytes) to project ${projectId}…`));
    const res = await apiFetch(`projects/${projectId}/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}`, Accept: 'text/event-stream', 'Content-Length': String(total) },
      body: Readable.from(upload()),
      opts: { ...opts, timeoutMs: opts.timeoutMs || 15 * 60 * 1000 }, raw: true,
    }).catch((err) => { throw new Error(`Could not reach DepServe at ${cfg.apiUrl}: ${err.message}. Check URL, TLS, and network.`); });
    process.stdout.write('\n');
    if (!res.ok) {
      const text = await res.text(); let msg = text;
      try { msg = JSON.parse(text).error || text; } catch { /* keep response */ }
      throw new Error(`Deploy failed (${res.status}): ${msg}`);
    }
    let failed = false;
    await readSSE(res, (event, data) => {
      const printable = data.replace(/\\n/g, '\n');
      if (event === 'log' || event === 'status') process.stdout.write(printable.endsWith('\n') ? printable : printable + '\n');
      else if (event === 'error') { failed = true; console.error(pc.red(printable)); }
      else if (event === 'done') console.log(pc.green('Deploy finished:'), printable);
      else console.log(`[${event}]`, printable);
    });
    if (failed) process.exitCode = 1;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function gitArchive(ref, outPath) { return new Promise((resolve, reject) => { const child = spawn('git', ['archive', '--format=tar.gz', '-o', outPath, ref], { stdio: ['ignore', 'inherit', 'inherit'] }); child.on('error', (err) => reject(new Error(`git not found or failed: ${err.message}. Install git and run inside a repository.`))); child.on('close', (code) => code === 0 ? resolve() : reject(new Error(`git archive failed (exit ${code}). Are you inside a git repo?`))); }); }
function gitRevParse(ref) { return new Promise((resolve) => { const child = spawn('git', ['rev-parse', ref], { stdio: ['ignore', 'pipe', 'ignore'] }); let out = ''; child.stdout.on('data', (d) => { out += d; }); child.on('close', () => resolve(out.trim())); child.on('error', () => resolve('')); }); }
