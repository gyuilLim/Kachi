import {configureAI,currentProvider} from '../lib/ai/settings.ts';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { isIP } from 'node:net';
import { networkInterfaces } from 'node:os';
import type { ViteDevServer } from 'vite';
import { PROJECT_ROOT, getSqlite, closeLocalDatabase } from '../lib/pigeon/local-database.ts';
import { isLocalRequest } from '../lib/pigeon/local-access.ts';
import { sendResponse } from '../lib/pigeon/http-response.ts';
import { GET as getGithub, POST as refreshGithub } from '../app/api/github/route.ts';
import { GET as getModels, POST as refreshModels } from '../app/api/models/route.ts';
import { GET as getIssues, POST as refreshIssues } from '../app/api/issues/route.ts';
import { GET as getNews, POST as refreshNews } from '../app/api/news/route.ts';
import { GET as getTopics, POST as createTopic, PATCH as editTopic, DELETE as removeTopic } from '../app/api/topics/route.ts';
import { GET as getTopicFeed, POST as refreshTopicFeed } from '../app/api/topics/feed/route.ts';
import { topicsService, shutdownTopics } from '../lib/topics/service.ts';
import { GET as getRepos, POST as followRepo, PATCH as editRepo, DELETE as unfollowRepo } from '../app/api/repos/route.ts';
import { POST as refreshRepos } from '../app/api/repos/refresh/route.ts';
import { reposService, shutdownRepos } from '../lib/repos/service.ts';
import { GET as getSaved, POST as saveItem, DELETE as removeSaved } from '../app/api/saved/route.ts';
import { GET as getImage } from '../app/api/image/route.ts';
import { GET as getResearch, POST as startResearch } from '../app/api/research/route.ts';
import { POST as observeResearch } from '../app/api/research/agent/route.ts';
import { modelsFeed, shutdownModels } from '../lib/models/feed.ts';
import { issuesFeed, shutdownIssues } from '../lib/issues/feed.ts';
import { newsFeed, shutdownNews } from '../lib/news/feed.ts';
import { researchService, shutdownResearch } from '../lib/research/service.ts';
import { shutdownTranslations } from '../lib/github/auto-translations.ts';
import { shutdownGithubReadmeBriefs } from '../lib/github/readme-briefs.ts';
import { shutdownHighlights } from '../lib/reading/highlights.ts';
import { shutdownContentTranslations } from '../lib/i18n/service.ts';
import { shutdownImages } from '../lib/images/service.ts';
import { SAVED_BODY_LIMIT } from '../lib/saved/validation.ts';

const args = process.argv.slice(2);
function option(name: string, fallback: string) { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1] || ''; }
const port = Number(option('--port', process.env.PORT || '3000'));
const host = option('--host', process.env.KACHI_HOST || '127.0.0.1');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a port between 1024 and 65535.');
const addresses = new Set(Object.values(networkInterfaces()).flatMap(values => values?.map(value => value.address) || []));
const container = host==='0.0.0.0' && process.env.KACHI_CONTAINER==='1' && args.includes('--production');
if (!container && (!isIP(host) || !addresses.has(host))) throw new Error('Choose a local interface IP with --host or KACHI_HOST.');
const allowedHosts = [host.includes(':') ? `[${host}]` : host];
const production = args.includes('--production');
const pages = new Set(['/', '/models', '/issues', '/news', '/topics', '/repos', '/saved']);
const routes: Record<string, Partial<Record<string, (request: Request) => Promise<Response>>>> = {
  '/api/github': { GET: getGithub, POST: refreshGithub },
  '/api/models': { GET: getModels, POST: refreshModels },
  '/api/issues': { GET: getIssues, POST: refreshIssues },
  '/api/news': { GET: getNews, POST: refreshNews },
  '/api/topics': { GET: getTopics, POST: createTopic, PATCH: editTopic, DELETE: removeTopic },
  '/api/topics/feed': { GET: getTopicFeed, POST: refreshTopicFeed },
  '/api/repos': { GET: getRepos, POST: followRepo, PATCH: editRepo, DELETE: unfollowRepo },
  '/api/repos/refresh': { POST: refreshRepos },
  '/api/saved': { GET: getSaved, POST: saveItem, DELETE: removeSaved },
  '/api/image': { GET: getImage },
  '/api/research': { GET: getResearch, POST: startResearch },
  '/api/research/agent': { POST: observeResearch },
};
getSqlite(); researchService();
routes['/api/ai'] = configureAI(host,container,()=>{
if (process.env.KACHI_DISABLE_BACKGROUND !== '1') { modelsFeed().start(); issuesFeed().start(); newsFeed().start(); topicsService().start(); reposService().start(); }
});
let vite: ViteDevServer | undefined;
const mime: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer(async (incoming, outgoing) => {
  const disconnected = new AbortController();
  incoming.once('aborted', () => disconnected.abort()); outgoing.once('close', () => disconnected.abort());
  const reply = (status: number, error: string) => { outgoing.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); outgoing.end(JSON.stringify({ error })); };
  try {
    const origin = typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined;
    const url = `http://${incoming.headers.host || ''}${incoming.url || '/'}`;
    if (!isLocalRequest(url, origin, incoming.headers['sec-fetch-site'] as string | undefined, allowedHosts)) { reply(403, 'Use the same local workspace origin.'); return; }
    const pathname = new URL(url).pathname;
    if (/^\/(?:data|\.runtime|\.git)(?:\/|$)|^\/\.env(?:\.|$)/.test(decodeURIComponent(pathname))) { reply(404, 'Not found.'); return; }
    if (pathname.startsWith('/api/')) {
      if (!currentProvider() && routes[pathname] && !['/api/ai','/api/saved'].includes(pathname)) { reply(409, 'Connect an AI provider first.'); return; }
      const handler = routes[pathname]?.[incoming.method || 'GET'];
      if (!handler) { reply(routes[pathname] ? 405 : 404, 'Not found or unsupported method.'); return; }
      const chunks: Buffer[] = []; let size = 0;
      for await (const chunk of incoming) {
        size += chunk.length;
        if (size > (pathname === '/api/saved' ? SAVED_BODY_LIMIT : 24_000)) { reply(413, 'Request too large.'); return; }
        chunks.push(Buffer.from(chunk));
      }
      const request = new Request(url, { method: incoming.method, headers: incoming.headers as Record<string, string>, signal: disconnected.signal, ...(size ? { body: Buffer.concat(chunks) } : {}) });
      await sendResponse(await handler(request), outgoing, disconnected.signal); return;
    }
    if (!['GET', 'HEAD'].includes(incoming.method || '')) { reply(405, 'Unsupported method.'); return; }
    if (!extname(pathname) && !pages.has(pathname) && !(vite && (pathname.startsWith('/@') || pathname.startsWith('/node_modules/')))) { reply(404, 'Not found.'); return; }
    if (vite) { vite.middlewares(incoming, outgoing, () => reply(404, 'Not found.')); return; }
    const directory = resolve(PROJECT_ROOT, 'dist');
    let file = pages.has(pathname) ? resolve(directory, 'index.html') : resolve(directory, '.' + decodeURIComponent(pathname));
    if (!file.startsWith(directory + sep)) { reply(403, 'Not found.'); return; }
    try { if (!(await stat(file)).isFile()) throw new Error(); } catch { reply(404, 'Not found.'); return; }
    const content = await readFile(file);
    outgoing.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    outgoing.end(incoming.method === 'HEAD' ? undefined : content);
  } catch (error) {
    if (disconnected.signal.aborted) return;
    console.error('Kachi request failed:', error instanceof Error ? error.name : 'unknown');
    if (outgoing.headersSent) outgoing.destroy(); else reply(500, 'The request could not be completed.');
  }
});
if (!production) {
  const { createServer: createViteServer } = await import('vite');
  vite = await createViteServer({ configFile: resolve(PROJECT_ROOT, 'vite.config.ts'), root: PROJECT_ROOT, server: { middlewareMode: true, allowedHosts, hmr: { server } }, appType: 'spa' });
} else {
  try { await stat(resolve(PROJECT_ROOT, 'dist/index.html')); } catch { throw new Error('Run npm run build before npm start.'); }
}
server.on('error', async (error: NodeJS.ErrnoException) => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Choose another with --port.` : error.message); await vite?.close(); closeLocalDatabase(); process.exit(1); });
server.listen(port, host, () => console.log(`Kachi  http://${allowedHosts[0]}:${port}\nData   ${process.env.KACHI_DATA_DIR || resolve(PROJECT_ROOT, 'data')}`));
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, async () => {
  if (stopping) return; stopping = true; server.close();
  await Promise.all([shutdownContentTranslations(), shutdownResearch(), shutdownTranslations(), shutdownGithubReadmeBriefs(), shutdownModels(), shutdownIssues(), shutdownNews(), shutdownTopics(), shutdownRepos(), shutdownHighlights(), shutdownImages()]);
  await vite?.close(); closeLocalDatabase(); process.exit(0);
});
