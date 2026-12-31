import {spawn} from 'node:child_process';
import {ProcessFailure,providerFailure,type ProcessFailureCode} from './process-error.ts';
const baseEnvNames = ['HOME', 'CODEX_HOME', 'PATH', 'LANG', 'LC_ALL', 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'REQUESTS_CA_BUNDLE', 'HTTPS_PROXY', 'HTTP_PROXY', 'ALL_PROXY', 'NO_PROXY'];
export function processEnvironment(): NodeJS.ProcessEnv { return { NODE_ENV: 'production', ...Object.fromEntries(baseEnvNames.filter(k => process.env[k] !== undefined).map(k => [k, process.env[k]])) }; }

// Commands and arguments are fixed by the server; topics and evidence travel through stdin.
export function runProcess(binary: string, args: string[], input: string, cwd: string, env: NodeJS.ProcessEnv, signal: AbortSignal, timeoutMs: number): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    if (signal.aborted) { reject(new ProcessFailure('cancelled')); return; }
    const child = spawn(binary, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
    let output = ''; let size = 0; let killed = false; let problem:ProcessFailureCode='failed'; let forceTimer: ReturnType<typeof setTimeout> | undefined;
    const stop = (code:ProcessFailureCode) => {
      if (killed) return; killed = true; problem = code;
      const kill = (sig: NodeJS.Signals) => { try { if (child.pid && process.platform !== 'win32') process.kill(-child.pid, sig); else child.kill(sig); } catch { /* Already exited. */ } };
      kill('SIGTERM'); forceTimer = setTimeout(() => kill('SIGKILL'), 3000); forceTimer.unref();
    };
    const abort = () => stop('cancelled');
    signal.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => stop('timeout'), timeoutMs); timer.unref();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => { size += Buffer.byteLength(chunk); if (size > 8_000_000) stop('output-limit'); else output += chunk; });
    // Consume stderr without exposing provider responses or local paths through the public API.
    child.stderr.on('data', () => {});
    child.stdin.on('error', () => {});
    const cleanup = () => { clearTimeout(timer); if (forceTimer && !killed) clearTimeout(forceTimer); signal.removeEventListener('abort', abort); };
    child.once('error', () => { cleanup(); reject(new ProcessFailure('unavailable')); });
    child.once('close', code => { cleanup(); if (killed) reject(new ProcessFailure(problem)); else if(code!==0)reject(providerFailure(output));else resolvePromise(output); });
    child.stdin.end(input);
  });
}
