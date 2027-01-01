import { body, failure, HttpError, json, requireUser } from '../../../lib/pigeon/server.ts';
import { reposService } from '../../../lib/repos/service.ts';
import { assertCanFollow, followRepo, repoId, repoInput, repoOptions, unfollowRepo, updateRepo } from '../../../lib/repos/store.ts';
import { decorate } from './feed.ts';

const idOf = (request: Request) => repoId.parse(new URL(request.url).searchParams.get('id'));
export async function GET(request: Request) { try { await requireUser(request); return json(decorate(reposService().get(), request)); } catch (error) { return failure(error, request); } }
export async function POST(request: Request) {
  try {
    await requireUser(request); const input = repoInput.parse(await body(request)); assertCanFollow(input.repo);
    const repo = await reposService().resolve(input.repo).catch(() => { throw new HttpError(422, '저장소를 읽지 못했어요. 공개 저장소의 이름이나 주소인지 확인해주세요.'); });
    return json({ repo: followRepo({ ...input, repo }) }, 201);
  } catch (error) { return failure(error, request); }
}
export async function PATCH(request: Request) {
  try { await requireUser(request); const id = idOf(request), repo = updateRepo(id, repoOptions.parse(await body(request))); reposService().invalidate(id); return json({ repo }); } catch (error) { return failure(error, request); }
}
export async function DELETE(request: Request) {
  try { await requireUser(request); const id = idOf(request); unfollowRepo(id); reposService().invalidate(id); return json({ removed: true }); } catch (error) { return failure(error, request); }
}
