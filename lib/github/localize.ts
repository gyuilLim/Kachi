import { sourceSummary } from './parser.ts';
import { reviewedSummary } from './reviewed.ts';
import { koreanBrief, koreanIntroduction } from './translations.ts';
import type { GithubFeed, ProjectSummary } from './types.ts';

// Apply to both fresh and cached feeds so a new translation never waits for the feed TTL.
// Always derive from the original introduction, never from a previously cached translation.
export function localizeGithubFeed(feed: GithubFeed): GithubFeed {
  return { ...feed, projects: feed.projects.map(project => {
    const translation = koreanIntroduction(project.fullName, project.description);
    const fallback = sourceSummary(project.fullName, project.description);
    const summary: ProjectSummary = reviewedSummary(project.fullName, project.description)
      ?? (translation ? { ...fallback, text: koreanBrief(project.fullName, project.description) ?? translation.text, kind: 'translated' } : fallback);
    return { ...project, summary: { ...summary, ...(translation ? { translation } : {}) } };
  }) };
}
