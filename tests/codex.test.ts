import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {structured,codexArguments} from '../lib/ai/structured.ts';
import {ProcessFailure,providerFailure} from '../lib/research/process-error.ts';
import {runProcess,processEnvironment} from '../lib/research/subprocess.ts';

test('provider errors distinguish Codex authentication and limits without exposing raw responses',()=>{
  const auth=providerFailure(JSON.stringify({is_error:true,result:'Failed to authenticate: this login reached its time limit and cannot be renewed. session=private'}));
  assert.equal(auth.code,'auth');assert.ok(!auth.message.includes('session=private'));
  const codex=providerFailure('{"type":"thread.started"}\n'+JSON.stringify({type:'turn.failed',error:{message:'401 Unauthorized, token expired. secret=do-not-expose'}}));
  assert.equal(codex.code,'auth');assert.ok(!codex.message.includes('do-not-expose'));
  assert.equal(providerFailure(JSON.stringify({type:'error',message:'usage limit reached'})).code,'rate-limit');
  assert.equal(providerFailure(JSON.stringify({is_error:false,result:'Article says authentication_error'})).code,'failed');
  assert.equal(providerFailure('arbitrary provider log token=private').code,'failed');
});
test('Codex calls retain existing auth but isolate configuration, tools, memory, hooks and output schema',()=>{
  const args=codexArguments('/tmp/schema.json','/tmp/answer.json');
  for(const flag of ['--ignore-user-config','--ephemeral','--skip-git-repo-check','--no-read-memories','--no-subagents'])assert.ok(args.includes(flag));
  assert.equal(args[args.indexOf('--sandbox')+1],'read-only');assert.equal(args[args.indexOf('--web-search')+1],'disabled');
  for(const feature of ['shell_tool','apps','hooks','multi_agent','multi_agent_v2','in_app_browser','memories'])assert.ok(args.some((a,i)=>a==='--disable'&&args[i+1]===feature));
  assert.ok(!args.includes('--dangerously-bypass-approvals-and-sandbox'));assert.equal(args.at(-1),'-');
  assert.equal(processEnvironment().OPENAI_API_KEY,undefined);assert.equal(processEnvironment().ANTHROPIC_API_KEY,undefined);
});
async function fake(work:(directory:string)=>Promise<void>,body?:string){
  const directory=mkdtempSync(join(tmpdir(),'pigeon-codex-test-'));const old=process.env.KACHI_CODEX_BIN;const binary=join(directory,'codex');
  const code=body||`const output=args[args.indexOf('--output-last-message')+1];
  fs.appendFileSync(${JSON.stringify(join(directory,'events'))},'start\\n');
  setTimeout(()=>{fs.writeFileSync(output,JSON.stringify({ok:true,cwd:process.cwd(),hasEvidence:input.includes('<evidence>')}));fs.appendFileSync(${JSON.stringify(join(directory,'events'))},'end\\n');console.log(JSON.stringify({type:'turn.completed'}));},80);`;
  writeFileSync(binary,"#!/usr/bin/env node\nconst fs=require('node:fs');const args=process.argv.slice(2);const input=fs.readFileSync(0,'utf8');\n"+code,{mode:0o700});process.env.KACHI_CODEX_BIN=binary;
  try{await work(directory);}finally{if(old===undefined)delete process.env.KACHI_CODEX_BIN;else process.env.KACHI_CODEX_BIN=old;rmSync(directory,{recursive:true,force:true});}
}
test('Codex returns only final structured data, bounds concurrency, cleans temporary evidence and cancels queued work',async()=>fake(async directory=>{
  const controller=new AbortController();const calls=Array.from({length:6},(_,i)=>structured('Return the JSON.',{type:'object'},{title:'기사 '+i},i===4?controller.signal:new AbortController().signal));
  const cancelled=assert.rejects(calls[4],(e:unknown)=>e instanceof ProcessFailure&&e.code==='cancelled');controller.abort();await cancelled;
  const results=await Promise.all(calls.filter((_,i)=>i!==4)) as {ok:boolean;cwd:string;hasEvidence:boolean}[];
  for(const result of results){assert.equal(result.ok,true);assert.equal(result.hasEvidence,true);assert.equal(existsSync(result.cwd),false);}
  let active=0,peak=0;for(const event of readFileSync(join(directory,'events'),'utf8').trim().split('\n')){active+=event==='start'?1:-1;peak=Math.max(peak,active);}assert.equal(active,0);assert.equal(peak,2);
}));
test('malformed Codex final output is rejected and does not consume a permanent worker slot',async()=>fake(async()=>{
  await assert.rejects(structured('Return JSON.',{}, {},new AbortController().signal),(e:unknown)=>e instanceof ProcessFailure&&e.code==='invalid-output');
},"fs.writeFileSync(args[args.indexOf('--output-last-message')+1], 'not-json');"));
test('nonzero subprocess exits preserve safe authentication classification and timeout cancellation',async()=>{
  await assert.rejects(runProcess(process.execPath,['-e',`console.log(JSON.stringify({type:'turn.failed',error:{message:'401 Unauthorized token expired SECRET'}}));process.exit(1)`],'',tmpdir(),processEnvironment(),new AbortController().signal,2000),(e:unknown)=>e instanceof ProcessFailure&&e.code==='auth'&&!e.message.includes('SECRET'));
  await assert.rejects(runProcess(process.execPath,['-e','setInterval(()=>{},1000)'],'',tmpdir(),processEnvironment(),new AbortController().signal,50),(e:unknown)=>e instanceof ProcessFailure&&e.code==='timeout');
});
