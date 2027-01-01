import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

async function freePort() {
  const socket = createServer(); socket.listen(0, '127.0.0.1'); await once(socket, 'listening');
  const address = socket.address(); assert.ok(address && typeof address === 'object');
  const port = address.port; await new Promise<void>(resolve => socket.close(() => resolve())); return port;
}
async function stop(child: ChildProcess) { if (child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit'); } }
async function start(directory: string, port: number) {
  const child = spawn(process.execPath, ['--experimental-strip-types', 'scripts/local-server.ts', '--host', '127.0.0.1', '--port', String(port)], { cwd: process.cwd(), env: { ...process.env, KACHI_DATA_DIR: directory, KACHI_DISABLE_BACKGROUND: '1', KACHI_CODEX_BIN: 'kachi-test-codex-not-installed' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = ''; child.stdout!.on('data', value => { output += String(value); }); child.stderr!.on('data', value => { output += String(value); });
  const until = Date.now() + 20_000;
  while (!output.includes('Kachi  http://')) {
    if (child.exitCode !== null || Date.now() > until) { await stop(child); throw new Error('Server did not start: ' + output.slice(-1000)); }
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  return child;
}

test('fresh public server serves four readers, keeps saved data and has no private endpoints', { timeout: 40000 }, async () => {
  const directory = mkdtempSync(join(tmpdir(), 'kachi-server-')); const port = await freePort(); const base = `http://127.0.0.1:${port}`;
  let child = await start(directory, port);
  try {
    for (const path of ['/', '/models', '/issues', '/news', '/topics', '/repos', '/saved']) {
      const response = await fetch(base + path); assert.equal(response.status, 200); assert.match(await response.text(), /lang="en"/);
    }
    for (const path of ['/api/ports','/api/ports/stop','/api/remote-sensing','/api/profile','/api/brief','/ports','/remote-sensing','/data/kachi.sqlite','/.env.local','/.runtime/vendor-skills/README.md']) assert.equal((await fetch(base + path)).status, 404, path);
    assert.deepEqual((await (await fetch(base + '/api/saved')).json() as {items:unknown[]}).items, []);
    const item = { kind:'github', period:'daily', item:{ fullName:'example/tool', owner:'example', name:'tool', url:'https://github.com/example/tool', rank:1, description:'Example introduction.', language:'TypeScript', stars:10, forks:1, starsGained:2, summary:{text:'A test project that organizes public source documents.',useCase:'Read and save documentation.',points:['Keeps source links.'],kind:'source',reviewedAt:null,sourceUrl:'https://github.com/example/tool#readme'} } };
    const write = () => fetch(base + '/api/saved?lang=en', { method:'POST', headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify(item) });
    assert.equal((await write()).status, 200);
    const english = await (await fetch(base+'/api/saved?id=github:example/tool&lang=en')).json() as {item:{savedAt:string;item:{url:string}}};
    const korean = await (await fetch(base+'/api/saved?id=github:example/tool&lang=ko')).json() as typeof english;
    assert.equal(english.item.savedAt,korean.item.savedAt); assert.equal(english.item.item.url,korean.item.item.url);
    const crossSite = await fetch(base+'/api/saved?id=github:example/tool', { method:'DELETE',headers:{Origin:'https://other.example'} }); assert.equal(crossSite.status,403);
    const unknown = await fetch(base+'/api/saved', { method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({...item,kind:'unsupported'}) }); assert.equal(unknown.status,400);
    await stop(child); child = await start(directory, port);
    assert.equal(((await (await fetch(base+'/api/saved')).json()) as {items:unknown[]}).items.length,1);
  } finally { await stop(child); rmSync(directory,{recursive:true,force:true}); }
});
