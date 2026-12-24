import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {createApp} from '../server.mjs';import {Store} from '../store.mjs';import {foreverChange,foreverSnapshot,validDay} from '../forever.mjs';import {attentionEvents} from '../push-events.mjs';
const names={mahmoud:'mahmoud@example.test',safy:'safy@example.test'};
// The build machine holds the real addresses; these tests must never use them.
process.env.MAHMOUD_EMAIL=names.mahmoud;process.env.SAFY_EMAIL=names.safy;
const authFetch=async(url,opts)=>{const name=String(url).includes('/token?')?JSON.parse(opts.body).email.split('@')[0]:opts.headers.Authorization.split(' ')[1],user={id:name+'-uid',email:name+'@example.test',email_confirmed_at:'2026-01-01'};return Response.json(String(url).includes('/token?')?{user,access_token:name,refresh_token:name,expires_in:3600}:user);};
async function app(){
 const store=new Store(':memory:'),server=createApp({store,origin:'http://localhost',secret:'test secret with over thirty characters',testing:true,authFetch,pushSend:async()=>({})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,cookies={};
 const call=(who,path,body)=>fetch(base+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost',Cookie:cookies[who]||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 for(const who of ['mahmoud','safy']){const r=await call(who,'/api/login',{email:names[who],password:'test-password'});if(r.status!==200){server.closeAllConnections();server.close();store.close();}assert.equal(r.status,200);cookies[who]=r.headers.get('set-cookie').split(';')[0];}
 const state=async who=>(await call(who,'/api/state')).json(),cmd=async(who,type,data={})=>{const r=await call(who,'/api/command',{id:randomUUID(),type,data});return {status:r.status,...await r.json()};};
 return {store,server,call,state,cmd,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));store.close();}};
}
const yesterday=()=>new Date(Date.now()-3*86400000).toISOString().slice(0,10),soon=()=>new Date(Date.now()+20*86400000).toISOString().slice(0,10);
test('Safy receives nothing about Forever until Mahmoud places it, and again after he takes it back',async()=>{
 const a=await app();try{
  const before=await (await a.call('safy','/api/state')).text();assert.equal(JSON.parse(before).forever,null);assert.doesNotMatch(before,/Etf2na|at2dmlk|agreement/);
  assert.equal((await a.state('mahmoud')).forever.placed,false);
  for(const type of ['forever.yes','forever.need','forever.felt','forever.back','forever.day'])assert.equal((await a.cmd('safy',type,{text:'x',day:soon()})).status,404);
  assert.equal((await a.cmd('safy','forever.place',{note:'x'})).status,404);
  assert.equal((await a.cmd('mahmoud','forever.place',{note:'   '})).status,400);
  assert.equal((await a.state('safy')).forever,null);
  assert.equal((await a.cmd('mahmoud','forever.place',{note:'My secret letter'})).status,200);
  const raw=await (await a.call('safy','/api/state')).text(),seen=JSON.parse(raw);assert.equal(seen.forever.placed,true);assert.equal(seen.forever.agreement.reply,'Etf2na');
  assert.doesNotMatch(raw,/My secret letter/);assert.equal('note' in seen.forever,false);assert.equal(seen.inbox.length,0,'placing is silent');
  const rev=seen.forever.rev;await a.cmd('mahmoud','forever.place',{note:'My better letter'});assert.equal((await a.state('safy')).forever.rev,rev,'rewording is not news');
  await a.cmd('mahmoud','forever.withdraw');assert.equal((await a.state('safy')).forever,null);
 }finally{await a.close();}
});
test('public files say nothing about the agreement',async()=>{const a=await app();try{for(const f of ['/forever.js','/forever.css','/forever-app.css','/forever-card.css','/app.js','/']){const r=await a.call('none',f),t=await r.text();assert.equal(r.status,200,f);assert.doesNotMatch(t,/Etf2na|at2dmlk|hn7dd/,f);}for(const f of ['/forever-serif.woff2','/forever-sans.woff2'])assert.equal((await a.call('none',f)).headers.get('content-type'),'font/woff2');}finally{await a.close();}});
test('the whole path: need, step, felt, yes, day, and the two chat cards',async()=>{
 const a=await app();try{
  await a.cmd('mahmoud','forever.place',{note:'Letter'});assert.equal((await a.cmd('mahmoud','forever.yes')).status,404,'he can never answer for her');
  assert.equal((await a.cmd('safy','forever.need',{text:'Time'})).status,200);assert.equal((await a.state('mahmoud')).forever.need,'Time');
  assert.equal((await a.cmd('mahmoud','forever.step',{text:'I will wait',need:'Other'})).status,409);assert.equal((await a.cmd('mahmoud','forever.felt')).status,404);
  assert.equal((await a.cmd('mahmoud','forever.step',{text:'I will wait',need:'Time'})).status,200);assert.equal((await a.cmd('safy','forever.felt')).status,200);
  assert.equal((await a.cmd('safy','forever.yes')).status,200);assert.equal((await a.cmd('safy','forever.yes')).status,409);assert.equal((await a.cmd('mahmoud','forever.withdraw')).status,409);
  let s=await a.state('safy'),m=await a.state('mahmoud');assert.equal(s.forever.note,'Letter');assert.equal(m.forever.ans,true);assert.equal(m.forever.cards.length,1);
  for(const v of [s,m]){const c=v.messages.filter(x=>x.id.startsWith('forever-'));assert.equal(c.length,1);assert.equal(c[0].author,'Together');}
  assert.ok(m.inbox.some(i=>/Safy left something/.test(JSON.stringify(i))));
  assert.equal((await a.cmd('mahmoud','forever.day',{day:yesterday()})).status,400);assert.equal((await a.cmd('mahmoud','forever.day',{day:'2027-02-31'})).status,400);
  const day=soon();assert.equal((await a.cmd('mahmoud','forever.day',{day})).status,200);assert.equal((await a.cmd('mahmoud','forever.day.yes',{day})).status,409,'nobody confirms their own day');
  assert.equal((await a.cmd('safy','forever.day.no')).status,200);assert.equal((await a.cmd('safy','forever.day',{day})).status,200);assert.equal((await a.cmd('mahmoud','forever.day.yes',{day:'2030-01-01'})).status,409);assert.equal((await a.cmd('mahmoud','forever.day.yes',{day})).status,200);
  m=await a.state('mahmoud');assert.deepEqual(m.messages.filter(x=>x.id.startsWith('forever-')).map(x=>x.text),['Let’s make it real','Our day to talk\n'+day]);assert.equal(m.forever.cards.length,2);
  assert.equal((await a.cmd('mahmoud','forever.back')).status,404);assert.equal((await a.cmd('safy','forever.back')).status,200);
  m=await a.state('mahmoud');assert.equal(m.messages.filter(x=>x.id.startsWith('forever-')).length,0);assert.equal(m.forever.ans,false);assert.equal(m.forever.back,true);assert.equal('note' in (await a.state('safy')).forever,false);
  assert.equal((await a.cmd('safy','forever.yes')).status,200,'she can answer again');
 }finally{await a.close();}
});
test('notifications are discreet and reach only the other one',()=>{
 const base={id:'f',rev:1,placed:true,need:'',step:'',felt:false,ans:false,day:'',dayBy:null,dayOk:false},ev=(b,a,who)=>attentionEvents({forever:b},{forever:a},who);
 assert.deepEqual(ev(undefined,base,'Mahmoud'),[],'placing is silent');
 const need=ev(base,{...base,rev:2,need:'private words'},'Safy');assert.equal(need.length,1);assert.equal(need[0].to,'Mahmoud');assert.doesNotMatch(need[0].body,/private/);assert.deepEqual(need[0].target,{tab:'forever'});
 const yes=ev(base,{...base,rev:2,ans:true},'Safy');assert.equal(yes.length,1);assert.equal(yes[0].to,'Mahmoud');assert.doesNotMatch(yes[0].body,/real/);
 assert.equal(ev({...base,ans:true},{...base,rev:2,ans:true,day:'2027-01-01',dayBy:'Mahmoud'},'Mahmoud')[0].to,'Safy');
 assert.deepEqual(ev({...base,ans:true},{...base,rev:2,back:true},'Safy'),[],'a step back is not pushed');
});
test('days are real and not in the past',()=>{assert.equal(validDay('nope'),false);assert.equal(validDay('2027-02-30',Date.parse('2027-01-01')),false);assert.equal(validDay('2027-01-01',Date.parse('2027-01-01T20:00:00Z')),true);});
test('state from before Forever still works',()=>{const s={version:1};assert.equal(foreverSnapshot(s,'Safy'),null);assert.equal(foreverSnapshot(s,'Mahmoud').placed,false);assert.throws(()=>foreverChange({}, s,'Safy','forever.yes'));assert.equal(s.forever,undefined);});
test('the letter reaches her screen with her answer, and cards never block delivery receipts',async()=>{
 const {readFileSync}=await import('node:fs'),read=f=>readFileSync(new URL('../public/'+f,import.meta.url),'utf8');
 assert.match(read('forever.js'),/D\.note=server\.note/);assert.match(read('app.js'),/\['Echo','Together'\]\.includes\(m\.author\)/);
 assert.doesNotMatch(read('forever.js'),/command\('forever\.(seen|opened|progress)/,'what she opens is never sent');
});
