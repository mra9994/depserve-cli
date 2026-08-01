import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import pc from 'picocolors';
import { saveConfig, configPath } from '../config.js';

export async function loginCommand() {
  const rl = readline.createInterface({ input, output });
  try {
    const apiUrl = (await rl.question('DepServe API URL (e.g. https://depserve.example.com): ')).trim();
    const token = (await rl.question('API token (from your operator): ')).trim();
    const defaultProject = (await rl.question('Default project id (optional): ')).trim();

    if (!apiUrl || !token) {
      throw new Error('API URL and token are required');
    }
    try {
      // eslint-disable-next-line no-new
      new URL(apiUrl);
    } catch {
      throw new Error('API URL looks invalid — include https://');
    }

    const cfg = { apiUrl: apiUrl.replace(/\/$/, ''), token };
    if (defaultProject) cfg.defaultProject = defaultProject;
    saveConfig(cfg);

    console.log(pc.green(`Saved config to ${configPath()} (mode 0600).`));
    console.log(pc.dim('Token will not be printed again.'));
  } finally {
    rl.close();
  }
}
