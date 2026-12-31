import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const language = loadEnv(mode, root, 'VITE_').VITE_KACHI_DEFAULT_LANGUAGE === 'ko' ? 'ko' : 'en';
  return {
    plugins: [react(), { name: 'kachi-language', transformIndexHtml(html) { return language === 'en' ? html.replace('lang="ko"', 'lang="en"').replace('GitHub Trending · 까치', 'GitHub Trending · Kachi').replace('GitHub 프로젝트, 새 모델과 뉴스를 근거와 함께 읽고 저장하는 까치 브리핑', 'A self-hosted briefing reader for GitHub projects, model releases, and news.') : html; } }],
    define: { 'import.meta.env.VITE_KACHI_DEFAULT_LANGUAGE': JSON.stringify(language) },
    resolve: { alias: { '@': root } },
    build: { outDir: 'dist', emptyOutDir: true },
    server: { host: '127.0.0.1', strictPort: true, fs: { deny: ['**/.env*', '**/.git/**', '**/*.sqlite*', '**/.runtime/**', '**/data/**'] } },
  };
});
