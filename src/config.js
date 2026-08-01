import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DIR = path.join(os.homedir(), '.depserve');
const FILE = path.join(DIR, 'config.json');

export function configPath() {
  return FILE;
}

export function loadConfig() {
  if (!fs.existsSync(FILE)) {
    throw new Error(
      `Not logged in. Run: depserve login\n(expected config at ${FILE})`,
    );
  }
  const raw = fs.readFileSync(FILE, 'utf8');
  const cfg = JSON.parse(raw);
  if (!cfg.apiUrl || !cfg.token) {
    throw new Error('Config is incomplete. Run: depserve login');
  }
  return cfg;
}

export function saveConfig(cfg) {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(FILE, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
  try {
    fs.chmodSync(FILE, 0o600);
  } catch {
    // best-effort on platforms without chmod
  }
}

export function resolveProjectId(arg, cfg) {
  const id = arg || loadProjectIdFromRoot() || cfg.defaultProject;
  if (!id) {
    throw new Error(
      'Project id required. Pass it as an argument or set defaultProject in ~/.depserve/config.json',
    );
  }
  const projectId = String(id).toLowerCase();
  if (!isUUID(projectId)) {
    throw new Error('Project ID must be a UUID. Create or select a project in DepServe and update depserve.json.');
  }
  return projectId;
}


// A repository-local project ID makes `depserve deploy` convenient without
// placing API credentials in the repository. Explicit CLI arguments still win.
export function loadProjectIdFromRoot() {
  const root = gitRoot();
  if (!root) return null;
  const file = path.join(root, 'depserve.json');
  if (!fs.existsSync(file)) return null;

  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`Invalid ${file}: ${err.message}`);
  }
  if (!raw || Array.isArray(raw) || !Object.hasOwn(raw, 'projectId')) {
    throw new Error(`Invalid ${file}: expected { "projectId": "<UUID>" }`);
  }
  if (typeof raw.projectId !== 'string' || !isUUID(raw.projectId)) {
    throw new Error(`Invalid ${file}: projectId must be a UUID string`);
  }
  return raw.projectId.toLowerCase();
}

function gitRoot() {
  const result = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  });
  if (result.status !== 0) return null;
  return result.stdout.trim() || null;
}


function isUUID(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
