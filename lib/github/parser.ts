import { parseHTML } from 'linkedom';
import type { ProjectSummary, TrendingProject } from './types.ts';

const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();

export function parseCount(value: string | null | undefined): number | null {
  const match = clean(value).replace(/,/g, '').match(/^(\d+(?:\.\d+)?)\s*([km])?$/i);
  if (!match) return null;
  const count = Math.round(Number(match[1]) * (match[2]?.toLowerCase() === 'k' ? 1000 : match[2]?.toLowerCase() === 'm' ? 1_000_000 : 1));
  return Number.isSafeInteger(count) ? count : null;
}

export function sourceSummary(fullName: string, description: string): ProjectSummary {
  const excerpt = description.length > 320 ? `${description.slice(0, 317).trimEnd()}…` : description;
  return { text: excerpt || '프로젝트 소개가 등록되지 않았어요. GitHub에서 README를 확인해보세요.', useCase: null, points: [], kind: 'source', reviewedAt: null, sourceUrl: `https://github.com/${fullName}#readme` };
}

export function parseTrending(html: string): TrendingProject[] {
  const { document } = parseHTML(html);
  const projects: TrendingProject[] = [];
  const seen = new Set<string>();
  for (const row of document.querySelectorAll('article.Box-row')) {
    const href = row.querySelector('h2 a')?.getAttribute('href') ?? '';
    const match = href.match(/^\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.-]+)\/?$/);
    if (!match || ['.', '..'].includes(match[2])) continue;
    const fullName = `${match[1]}/${match[2]}`;
    if (seen.has(fullName.toLowerCase())) continue;
    seen.add(fullName.toLowerCase());
    const links = [...row.querySelectorAll('a[href]')];
    const metric = (suffix: string) => parseCount(links.find(a => a.getAttribute('href') === `/${fullName}/${suffix}`)?.textContent);
    const gainText = [...row.querySelectorAll('span')].map(n => clean(n.textContent)).find(t => /^\d[\d,.]*\s*[km]?\s+stars?\s+(?:today|this week)$/i.test(t));
    const gainMatch = gainText?.match(/^([\d,.]+\s*[km]?)\s+stars?/i);
    const description = clean(row.querySelector('p')?.textContent).slice(0, 1200);
    const url = `https://github.com/${fullName}`;
    const summary = sourceSummary(fullName, description);
    projects.push({ fullName, owner: match[1], name: match[2], url, rank: projects.length + 1, description, language: clean(row.querySelector('[itemprop="programmingLanguage"]')?.textContent) || null, stars: metric('stargazers'), forks: metric('forks'), starsGained: gainMatch ? parseCount(gainMatch[1]) : null, summary });
    if (projects.length === 30) break;
  }
  if (!projects.length) throw new Error('GitHub 인기 목록을 읽지 못했어요. 응답 형식을 확인해야 해요.');
  return projects;
}
