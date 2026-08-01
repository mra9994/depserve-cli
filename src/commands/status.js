import pc from 'picocolors';
import { loadConfig, resolveProjectId } from '../config.js';
import { apiFetch } from '../api.js';

export async function statusCommand(projectArg, opts) {
  const cfg = loadConfig();
  const id = resolveProjectId(projectArg, cfg);
  const data = await apiFetch(`projects/${id}`, { opts });
  console.log(pc.bold(`Project #${data.id} ${data.name || ''}`));
  console.log(`  deploy_type:     ${data.deploy_type}`);
  console.log(`  last_deploy_at:  ${data.last_deploy_at || '(never)'}`);
  console.log(`  recent tags:     ${(data.recent_image_tags || []).join(', ') || '(none)'}`);
  console.log(`  ssh_host:        ${data.ssh_host}`);
  console.log(`  remote_path:     ${data.remote_path}`);
}
