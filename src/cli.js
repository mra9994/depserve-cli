import { Command } from 'commander';
import { loginCommand } from './commands/login.js';
import { deployCommand } from './commands/deploy.js';
import { statusCommand } from './commands/status.js';
import { envPullCommand, envPushCommand } from './commands/env.js';
import { logsCommand } from './commands/logs.js';

export async function run(argv) {
  const program = new Command();
  program
    .name('depserve')
    .description('CLI for the DepServe self-hosted deploy platform')
    .version('1.0.0')
    .option('--insecure', 'Skip TLS certificate validation (dev only — loud warning)', false);

  program
    .command('login')
    .description('Save API URL and token to ~/.depserve/config.json')
    .action(async () => {
      await loginCommand(program.opts());
    });

  program
    .command('deploy')
    .description('git archive HEAD, upload to DepServe, stream deploy logs')
    .argument('[project]', 'project id (or set default in config)')
    .option('--ref <ref>', 'git ref to archive', 'HEAD')
    .action(async (project, opts) => {
      await deployCommand(project, { ...program.opts(), ...opts });
    });

  program
    .command('status')
    .description('Show deploy type, last deploy time, recent image tags')
    .argument('[project]', 'project id')
    .action(async (project) => {
      await statusCommand(project, program.opts());
    });

  const env = program.command('env').description('Manage remote env files');

  env
    .command('pull')
    .description('Fetch env files from the API')
    .argument('[project]', 'project id')
    .option('-o, --out <dir>', 'write files under this directory instead of printing')
    .action(async (project, opts) => {
      await envPullCommand(project, { ...program.opts(), ...opts });
    });

  env
    .command('push')
    .description('Upload a local env file to the API (triggers restart)')
    .argument('[project]', 'project id')
    .argument('[path]', 'local file path (default: .env)')
    .option('--file-path <path>', 'remote file_path grouping (default: ./)', './')
    .action(async (project, path, opts) => {
      await envPushCommand(project, path, { ...program.opts(), ...opts });
    });

  program
    .command('logs')
    .description('Stream live container logs (SSE)')
    .argument('[project]', 'project id')
    .action(async (project) => {
      await logsCommand(project, program.opts());
    });

  await program.parseAsync(argv);
}
