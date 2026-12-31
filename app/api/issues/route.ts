import { localizeFeed } from '../../../lib/i18n/service.ts';
import { illustrateIssues } from '../../../lib/images/feeds.ts';
import { z } from 'zod';
import { body, failure, json, requireUser } from '../../../lib/pigeon/server.ts';
import { issuesFeed } from '../../../lib/issues/feed.ts';
import { readingHighlights } from '../../../lib/reading/highlights.ts';
import type { IssuesFeed } from '../../../lib/issues/types.ts';

function emphasize(feed: IssuesFeed, refresh = false): IssuesFeed {
  const items = feed.items.map(item => ({ ...item, emphasis: readingHighlights().annotate({ title: item.title, texts: [item.summary, item.talkingPoint, ...item.caveats] }, refresh) }));
  return { ...feed, items, highlightPending: items.filter(item => item.emphasis.status === 'pending').length, highlightFailed: items.filter(item => item.emphasis.status === 'failed').length };
}
export async function GET(request: Request) {
  try { await requireUser(request); return json(localizeFeed(illustrateIssues(emphasize(issuesFeed().get())), request)); } catch (error) { return failure(error, request); }
}
export async function POST(request: Request) {
  try { await requireUser(request); z.object({}).strict().parse(await body(request)); return json(localizeFeed(illustrateIssues(emphasize(issuesFeed().get(true), true)), request, true)); } catch (error) { return failure(error, request); }
}
