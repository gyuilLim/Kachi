import test from 'node:test';
import assert from 'node:assert/strict';
import {readerEntry,withReaderEntry,readerFilter,type ReaderEntry} from '../lib/reading/history.ts';

const entry:ReaderEntry={version:1,page:'/news',scope:'news:korea',mode:'detail',selected:'article-12',listY:1540,listScroll:0,paired:true};
test('reader history preserves selection and scroll without replacing unrelated navigation state',()=>{
 const original={route:'news',externalState:{keep:true}};const state=withReaderEntry(original,entry);
 assert.deepEqual(readerEntry(state,'/news','news:korea'),entry);assert.deepEqual(state.externalState,{keep:true});assert.ok(!('pigeonReader' in original));
 assert.equal(readerEntry(state,'/models'),null);assert.equal(readerEntry(state,'/news','news:world'),null);
});
test('unrelated or malformed history entries cannot reopen a wrong reader or restore invalid positions',()=>{
 for(const state of [null,[],1,{pigeonReader:{...entry,version:2}},{pigeonReader:{...entry,mode:'modal'}},{pigeonReader:{...entry,listY:Infinity}},{pigeonReader:{...entry,listScroll:-1}},{pigeonReader:{...entry,selected:42}},{pigeonReader:{...entry,paired:'yes'}}])assert.equal(readerEntry(state),null);
 assert.deepEqual(withReaderEntry(null,entry),{pigeonReader:entry});
});
test('returning to a news region or GitHub period restores only the matching valid filter',()=>{
 const state=withReaderEntry(null,entry);assert.equal(readerFilter(state,'/news','news',['all','korea','world'] as const,'all'),'korea');
 assert.equal(readerFilter(state,'/','news',['all','korea','world'] as const,'all'),'all');
 assert.equal(readerFilter(state,'/news','github',['daily','weekly'] as const,'daily'),'daily');
 assert.equal(readerFilter(withReaderEntry(null,{...entry,scope:'news:unknown'}),'/news','news',['all','korea','world'] as const,'all'),'all');
 assert.equal(readerFilter(withReaderEntry(null,{...entry,page:'/',scope:'github:weekly'}),'/','github',['daily','weekly'] as const,'daily'),'weekly');
});
