import { RunAgentInputSchema } from '@ag-ui/core/schemas';
import { z } from 'zod';
import { body, failure, HttpError, requireUser } from '../../../../lib/pigeon/server.ts';
import { researchService } from '../../../../lib/research/service.ts';
import { repositorySchema } from '../../../../lib/research/input.ts';
import { researchEventStream } from '../../../../lib/research/ag-ui.ts';

export async function POST(request: Request) {
  try {
    await requireUser(request);
    const input = RunAgentInputSchema.parse(await body(request));
    z.string().min(1).max(200).parse(input.threadId); z.string().min(1).max(128).parse(input.runId);
    const { repo } = z.object({ repo: repositorySchema }).strict().parse(input.forwardedProps);
    if (input.messages.length || input.tools.length || input.context.length) throw new HttpError(400, '이 조사는 저장소의 진행 상태만 연결해요.');
    const service = researchService();
    if (service.observerCount >= 32) throw new HttpError(429, '열린 조사 화면이 많아요. 다른 화면을 닫고 다시 연결해주세요.');
    return researchEventStream(service, repo, input.threadId, input.runId, request.signal);
  } catch (error) { return failure(error); }
}
