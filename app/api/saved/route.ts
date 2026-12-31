import { message } from '../../../lib/i18n/catalog.ts';
import { failure, HttpError, json, requireUser } from '../../../lib/pigeon/server.ts';
import { getSaved, listSaved, removeSaved, saveItem } from '../../../lib/saved/store.ts';
import { SAVED_BODY_LIMIT, savedKey, validateSave } from '../../../lib/saved/validation.ts';
import { contentTranslations, requestLanguage } from '../../../lib/i18n/service.ts';
import type { SavedItem } from '../../../lib/saved/types.ts';

const localize = (item: SavedItem, request: Request): SavedItem => ({ ...item, item: contentTranslations().annotate(item.item, requestLanguage(request)) }) as SavedItem;

export async function GET(request: Request) {
  try {
    await requireUser(request);
    const id = new URL(request.url).searchParams.get('id');
    if (id === null) return json({ items: listSaved().map(item => contentTranslations().annotate(item, requestLanguage(request))) });
    const item = getSaved(savedKey.parse(id));
    return item ? json({ item: localize(item, request) }) : json({ error: message(requestLanguage(request), '저장한 항목을 찾지 못했어요.') }, 404);
  } catch (e) { return failure(e, request); }
}
export async function POST(request: Request) {
  try {
    await requireUser(request);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > SAVED_BODY_LIMIT) throw new HttpError(413, '저장할 내용이 너무 길어요.');
    let input: unknown;
    try { input = JSON.parse(raw); } catch { throw new HttpError(400, '입력 형식이 올바르지 않아요.'); }
    return json({ item: localize(saveItem(validateSave(input)), request) });
  } catch (e) { return failure(e, request); }
}
export async function DELETE(request: Request) {
  try {
    await requireUser(request);
    const id = savedKey.parse(new URL(request.url).searchParams.get('id'));
    removeSaved(id); return json({ removed: id });
  } catch (e) { return failure(e, request); }
}
