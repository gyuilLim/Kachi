import { spawnSync } from 'node:child_process';
const [major,minor] = process.versions.node.split('.').map(Number);
let failed = major < 22 || major === 22 && minor < 18;
console.log(`Node.js: ${process.versions.node}${failed ? ' — install 22.18 or newer' : ' (supported)'}`);
const binary = process.env.KACHI_CODEX_BIN || 'codex';
const version = spawnSync(binary, ['--version'], { encoding:'utf8', timeout:5000 });
if (version.status !== 0) { console.log('Codex CLI: unavailable — install it from https://developers.openai.com/codex/cli/'); failed = true; }
else {
  console.log(`Codex CLI: ${(version.stdout || '').trim()}`);
  const login = spawnSync(binary, ['login','status'], { encoding:'utf8', timeout:10000 });
  if (login.status !== 0) { console.log('Codex sign-in: unavailable — run codex login and sign in with ChatGPT'); failed = true; }
  else console.log('Codex sign-in: available');
}
console.log('The doctor does not make model requests or print credentials.');
process.exitCode = failed ? 1 : 0;
