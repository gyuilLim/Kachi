export interface ReaderEntry {
  version:1;
  page:string;
  scope:string;
  mode:'list'|'detail';
  selected:string;
  listY:number;
  listScroll:number;
  paired?:boolean;
}
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const position=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
export function readerEntry(state:unknown,page?:string,scope?:string):ReaderEntry|null {
  if(!record(state)||!record(state.pigeonReader))return null;
  const r=state.pigeonReader;
  if(r.version!==1||typeof r.page!=='string'||typeof r.scope!=='string'||typeof r.selected!=='string'||!['list','detail'].includes(String(r.mode))||!position(r.listY)||!position(r.listScroll)||r.paired!==undefined&&typeof r.paired!=='boolean')return null;
  if(page!==undefined&&r.page!==page||scope!==undefined&&r.scope!==scope)return null;
  return r as unknown as ReaderEntry;
}
export function withReaderEntry(state:unknown,entry:ReaderEntry):Record<string,unknown>{
  return{...(record(state)?state:{}),pigeonReader:entry};
}
export function readerFilter<T extends string>(state:unknown,page:string,prefix:string,values:readonly T[],fallback:T):T {
  const entry=readerEntry(state,page);const value=entry?.scope.startsWith(prefix+':')?entry.scope.slice(prefix.length+1):null;
  return values.includes(value as T)?value as T:fallback;
}
