import pc from 'picocolors';

export function warnInsecure(opts) {
  if (opts?.insecure) {
    console.error(pc.yellow('WARNING: --insecure disables TLS certificate validation. Dev/local use only.'));
  }
}
