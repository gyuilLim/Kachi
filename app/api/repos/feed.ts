import { localizeFeed } from '../../../lib/i18n/service.ts';
import { readingHighlights } from '../../../lib/reading/highlights.ts';
import type { ReposFeed } from '../../../lib/repos/types.ts';

export function decorate(feed: ReposFeed, request: Request, refresh = false) {
  const items = feed.items.map(item => ({ ...item, emphasis: readingHighlights().annotate({ title: item.name, texts: [item.summary, ...item.points, item.caveat || ''] }, refresh) }));
  // Only stories are translated; repository names and settings are not.
  return { ...feed, ...localizeFeed({ items }, request, refresh), highlightPending: items.filter(item => item.emphasis.status === 'pending').length };
}
