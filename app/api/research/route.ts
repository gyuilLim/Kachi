import { contentTranslations, requestLanguage } from '../../../lib/i18n/service.ts';
import type { ResearchState } from '../../../lib/research/types.ts';
import { z } from 'zod';
import { body, failure, json, requireUser } from '../../../lib/pigeon/server.ts';
import { researchService } from '../../../lib/research/service.ts';
import { activeStatuses } from '../../../lib/research/types.ts';
import { repositorySchema as repo } from '../../../lib/research/input.ts';

function localizeState(state: ResearchState, request: Request): ResearchState {
  if (requestLanguage(request) === 'ko') return state;
  const translated = contentTranslations().annotate({ state, localization: undefined }, requestLanguage(request));
  return { ...translated.state, localization: translated.localization };
}
export async function GET(request: Request) {
  try { await requireUser(request); return json(localizeState(researchService().state(repo.parse(new URL(request.url).searchParams.get('repo'))), request)); }
  catch (error) { return failure(error, request); }
}
export async function POST(request: Request) {
  try {
    await requireUser(request);
    const input = z.discriminatedUnion('action', [
      z.object({ action: z.literal('start'), repo, refresh: z.boolean().optional() }).strict(),
      z.object({ action: z.literal('cancel'), repo, runId: z.string().uuid() }).strict(),
    ]).parse(await body(request));
    const result = input.action === 'start' ? researchService().start(input.repo, input.refresh) : researchService().cancel(input.repo, input.runId);
    return json(result, result.run && activeStatuses.has(result.run.status) ? 202 : 200);
  } catch (error) { return failure(error, request); }
}
