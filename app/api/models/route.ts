import { localizeFeed } from '../../../lib/i18n/service.ts';
import { illustrateModels } from '../../../lib/images/feeds.ts';
import { z } from 'zod';
import { body, failure, json, requireUser } from '../../../lib/pigeon/server.ts';
import { modelsFeed } from '../../../lib/models/feed.ts';
import { emphasizeModels } from '../../../lib/reading/highlights.ts';
export async function GET(request: Request) {
  try { await requireUser(request); return json(localizeFeed(illustrateModels(emphasizeModels(modelsFeed().get())), request)); } catch (error) { return failure(error, request); }
}
export async function POST(request: Request) {
  try { await requireUser(request); z.object({}).strict().parse(await body(request)); return json(localizeFeed(illustrateModels(emphasizeModels(modelsFeed().get(true), true)), request, true)); } catch (error) { return failure(error, request); }
}
