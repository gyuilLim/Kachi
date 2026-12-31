import { localizeFeed } from '../../../lib/i18n/service.ts';
import { illustrateGithub } from '../../../lib/images/feeds.ts';
import {githubReadmeBriefs} from '../../../lib/github/readme-briefs.ts';
import { z } from 'zod';
import { body, failure, json, requireUser } from '../../../lib/pigeon/server.ts';
import { getGithubFeed } from '../../../lib/github/feed.ts';
import { emphasizeGithub } from '../../../lib/reading/highlights.ts';

const period = z.enum(['daily', 'weekly']);
export async function GET(request: Request) {
  try { await requireUser(request); return json(localizeFeed(illustrateGithub(emphasizeGithub(githubReadmeBriefs().annotate(await getGithubFeed(period.parse(new URL(request.url).searchParams.get('period') ?? 'daily'))))), request)); }
  catch (error) { return failure(error, request); }
}
export async function POST(request: Request) {
  try {
    await requireUser(request);
    const input = z.object({ period }).strict().parse(await body(request));
    return json(localizeFeed(illustrateGithub(emphasizeGithub(githubReadmeBriefs().annotate(await getGithubFeed(input.period, true),true), true)), request, true));
  } catch (error) { return failure(error, request); }
}
