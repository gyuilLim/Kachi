import { z } from 'zod';
import { body, failure, json, requireUser } from '../../../../lib/pigeon/server.ts';
import { localizeFeed } from '../../../../lib/i18n/service.ts';
import { topicsService } from '../../../../lib/topics/service.ts';
import { topicId } from '../../../../lib/topics/store.ts';
import { readingHighlights } from '../../../../lib/reading/highlights.ts';
import { representativeImages } from '../../../../lib/images/service.ts';
import type { TopicFeed } from '../../../../lib/topics/types.ts';

function decorate(feed: TopicFeed, request: Request, refresh = false) {
  const items = feed.items.map(item => ({ ...item,
    emphasis: readingHighlights().annotate({ title: item.title, texts: [item.summary, item.why, item.caveat || ''] }, refresh),
    ...representativeImages().annotate({ title: item.title, revision: JSON.stringify(item.sources), pages: item.sources.map(source => source.url) }),
  }));
  // Topic definitions belong to the user; translate story text, not their settings.
  const localized = localizeFeed({ items }, request, refresh);
  return { ...feed, ...localized, highlightPending: items.filter(item => item.emphasis.status === 'pending').length, imagePending: items.filter(item => item.imageStatus === 'pending').length };
}
export async function GET(request: Request) {
  try { await requireUser(request); const id = topicId.parse(new URL(request.url).searchParams.get('id')); return json(decorate(topicsService().get(id), request)); } catch (error) { return failure(error, request); }
}
export async function POST(request: Request) {
  try { await requireUser(request); const { id } = z.object({ id: topicId }).strict().parse(await body(request)); return json(decorate(topicsService().get(id, true), request, true)); } catch (error) { return failure(error, request); }
}
