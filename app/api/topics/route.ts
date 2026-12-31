import { body, failure, json, requireUser } from '../../../lib/pigeon/server.ts';
import { deleteTopic, listTopics, topicId, topicInput, writeTopic } from '../../../lib/topics/store.ts';
import { topicsService } from '../../../lib/topics/service.ts';

export async function GET(request: Request) { try { await requireUser(request); return json({ topics: listTopics() }); } catch (error) { return failure(error, request); } }
export async function POST(request: Request) { try { await requireUser(request); const topic = writeTopic(topicInput.parse(await body(request))); return json({ topic }, 201); } catch (error) { return failure(error, request); } }
export async function PATCH(request: Request) {
  try { await requireUser(request); const id = topicId.parse(new URL(request.url).searchParams.get('id')); const topic = writeTopic(topicInput.parse(await body(request)), id); topicsService().invalidate(id); return json({ topic }); } catch (error) { return failure(error, request); }
}
export async function DELETE(request: Request) {
  try { await requireUser(request); const id = topicId.parse(new URL(request.url).searchParams.get('id')); deleteTopic(id); topicsService().invalidate(id); return json({ removed: true }); } catch (error) { return failure(error, request); }
}
