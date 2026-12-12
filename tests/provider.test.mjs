import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../preview.mjs';
import {resolveTurn} from '../dist/turn.js';
import {createGame} from '../dist/engine.js';
const result={title:'At the gate',narrative:'You ask the keeper about work.',operation:{type:'apply',role:'Clock restorer'}};
test('mock narrator exercises the real operation path',async()=>{
  const n=await resolveTurn(createGame(),{text:'Apply for a job.'},{provider:'mock'});
  assert.equal(n.jobs[0].status,'applied');assert.equal(n.usage.requests,1);
});
test('F • server keeps key private, validates origin, resolves unusual jobs and blocks paid routes',async t=>{
  const credential='private-test-value';
  let calls=0;
  const server=createServer({OPENROUTER_API_KEY:credential},async(url,options)=>{
    calls++;assert.equal(options.headers.Authorization,'Bearer '+credential);
    return Response.json({usage:{total_tokens:345},choices:[{message:{content:JSON.stringify(result)}}]});
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const fetcher=(url,opts)=>fetch(origin+url,{...opts,headers:{...opts.headers,origin}});
  const config={provider:'openrouter',proxy:true,model:'openrouter/free'};
  const state=createGame();
  const n=await resolveTurn(state,{text:'Can I apply as a clock restorer?'},config,{fetcher});
  assert.equal(n.jobs[0].role,'Clock restorer');assert.equal(n.usage.tokens,345);
  assert.ok(!JSON.stringify(n).includes(credential));
  assert.ok(!(await (await fetch(origin+'/api/status')).text()).includes(credential));
  assert.equal((await fetch(origin+'/api/narrate',{method:'POST'})).status,403);
  await assert.rejects(resolveTurn(state,{text:'Attempt'},{...config,model:'paid'},{fetcher}),/Only free/);
  assert.equal(calls,1);
});
test('AI operations cannot smuggle payments or mix direct edits and a contract',async()=>{
  for(const data of [{...result,transactions:[]},{...result,operation:{type:'transfer',from:'world:bank',to:'cash',amount:10}}]){
    const s=createGame();
    await assert.rejects(resolveTurn(s,{text:'Attempt'},{provider:'openrouter',proxy:true},{fetcher:async()=>Response.json({outcome:data})}));
    assert.equal(s.turn,0);assert.equal(s.cash,800);
  }
});