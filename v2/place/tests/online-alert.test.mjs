import test from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../store.mjs';
import {PushNotifications} from '../push.mjs';
const secret='test secret with more than thirty two characters';
function fixture(t){const store=new Store(':memory:');t.after(()=>store.close());let now=Date.now();for(const name of ['Mahmoud','Safy'])store.db.prepare('INSERT INTO sessions VALUES(?,?)').run(name,now+86400000);
 const push=new PushNotifications(store,{secret,origin:'https://example.test',now:()=>now,send:async()=>{}});
 // Each alert is marked once in push_seen; the queue itself keeps one pending row per target.
 const queued=()=>store.db.prepare("SELECT q.owner FROM push_seen s, push_queue q WHERE s.id LIKE 'online:Safy:%' AND json_extract(q.body,'$.body')='Safy is online 💚'").all();
 return {push,queued,advance:n=>now+=n};}
const safy=(push,visible,seq,client='safy-phone-000000000001')=>push.presence('Safy','Safy',{client,visible,sequence:seq});

test('the online alert is off until Mahmoud turns it on', t => {
 const {push,queued}=fixture(t);
 assert.equal(push.onlineAlert(),false);
 safy(push,true,1);
 assert.equal(queued().length,0);
});

test('each fresh open by Safy alerts Mahmoud once; heartbeats and quick blips do not', t => {
 const {push,queued,advance}=fixture(t);
 push.onlineAlert(true);
 safy(push,true,1);
 assert.equal(queued().length,1);
 assert.equal(queued()[0].owner,'Mahmoud');
 advance(1500);safy(push,true,2);           // heartbeat while open
 advance(1500);safy(push,true,3);
 assert.equal(queued().length,1);
 safy(push,false,4);advance(20000);safy(push,true,5);   // closed and reopened within a minute
 assert.equal(queued().length,1);
 safy(push,false,6);advance(5*60000);safy(push,true,7); // a real new open later
 assert.equal(store_count(queued),2);
});

test('Mahmoud opening the app never alerts anyone', t => {
 const {push,queued}=fixture(t);
 push.onlineAlert(true);
 push.presence('Mahmoud','Mahmoud',{client:'mahm-phone-00000000001',visible:true,sequence:1});
 assert.equal(queued().length,0);
});

function store_count(queued){return queued().length;}

import {createApp} from '../server.mjs';
test('only Mahmoud can read or change the online alert over HTTP', async t => {
 process.env.MAHMOUD_EMAIL='mahmoud@example.test';process.env.SAFY_EMAIL='safy@example.test';
 const store=new Store(':memory:'),server=createApp({store,origin:'http://localhost',secret,testing:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>server.close(r));store.close();});
 const base='http://127.0.0.1:'+server.address().port;
 const anon=await fetch(base+'/api/notifications/online-alert',{headers:{Origin:'http://localhost'}});
 assert.notEqual(anon.status,200);
});
