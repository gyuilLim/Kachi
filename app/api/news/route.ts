import { localizeFeed } from '../../../lib/i18n/service.ts';
import { illustrateNews } from '../../../lib/images/feeds.ts';
import {z} from 'zod';
import {body,failure,json,requireUser} from '../../../lib/pigeon/server.ts';
import {newsFeed} from '../../../lib/news/feed.ts';
import {readingHighlights} from '../../../lib/reading/highlights.ts';
import type {NewsFeed} from '../../../lib/news/types.ts';
function emphasize(feed:NewsFeed,refresh=false):NewsFeed{
  const items=feed.items.map(item=>({...item,emphasis:readingHighlights().annotate({title:item.title,texts:[item.summary.text,item.impact.text,item.developments?.text||'',item.differences?.text||'',item.uncertainty?.text||'']},refresh)}));
  return{...feed,items,highlightPending:items.filter(item=>item.emphasis.status==='pending').length,highlightFailed:items.filter(item=>item.emphasis.status==='failed').length};
}
export async function GET(request:Request){try{await requireUser(request);return json(localizeFeed(illustrateNews(emphasize(newsFeed().get())), request));}catch(error){return failure(error, request);}}
export async function POST(request:Request){try{await requireUser(request);z.object({}).strict().parse(await body(request));return json(localizeFeed(illustrateNews(emphasize(newsFeed().get(true),true)), request, true));}catch(error){return failure(error, request);}}
