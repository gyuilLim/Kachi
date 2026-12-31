import { representativeImages } from './service.ts';
import type { GithubFeed } from '../github/types.ts';
import type { ModelsFeed } from '../models/types.ts';
import type { IssuesFeed } from '../issues/types.ts';
import type { NewsFeed } from '../news/types.ts';
import type { IllustratedItem } from './types.ts';
const pending=(items:IllustratedItem[])=>items.filter(i=>i.imageStatus==='pending').length;
export function illustrateGithub(feed:GithubFeed):GithubFeed {
  const projects=feed.projects.map(item=>({...item,...representativeImages().annotate({title:item.name,revision:JSON.stringify([item.description,item.summary.reviewedAt]),pages:[item.url]})}));
  return{...feed,projects,imagePending:pending(projects)};
}
export function illustrateModels(feed:ModelsFeed):ModelsFeed {
  const items=feed.items.map(item=>({...item,...representativeImages().annotate({title:item.name,revision:JSON.stringify(item.evidence),pages:[...item.evidence.filter(e=>e.kind==='announcement').map(e=>e.url),...item.evidence.map(e=>e.url)]})}));
  return{...feed,items,imagePending:pending(items)};
}
export function illustrateIssues(feed:IssuesFeed):IssuesFeed {
  const items=feed.items.map(item=>({...item,...representativeImages().annotate({title:item.title,revision:JSON.stringify([item.updatedAt,item.reports]),pages:item.reports.map(r=>r.url)})}));
  return{...feed,items,imagePending:pending(items)};
}
export function illustrateNews(feed:NewsFeed):NewsFeed {
  const items=feed.items.map(item=>({...item,...representativeImages().annotate({title:item.title,revision:JSON.stringify([item.updatedAt,item.reports]),pages:item.reports.map(r=>r.url)})}));
  return{...feed,items,imagePending:pending(items)};
}
