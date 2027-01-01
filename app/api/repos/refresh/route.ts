import { z } from 'zod';
import { body, failure, json, requireUser } from '../../../../lib/pigeon/server.ts';
import { reposService } from '../../../../lib/repos/service.ts';
import { decorate } from '../feed.ts';

export async function POST(request: Request) {
  try { await requireUser(request); z.object({}).strict().parse(await body(request)); return json(decorate(reposService().get(true), request, true)); } catch (error) { return failure(error, request); }
}
