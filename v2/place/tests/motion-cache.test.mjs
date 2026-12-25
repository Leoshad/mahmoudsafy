import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import vm from 'node:vm';
const source=readFileSync(new URL('../public/shared-touch.js',import.meta.url),'utf8');
const part=source.slice(source.indexOf('const MOTION_CACHE'),source.indexOf('const host='));
function phone({broken=false,status=200}={}){const kept=new Map(),boxes=new Set(['our-place-motion-old']);let downloads=0;
 const box={match:async u=>kept.has(u)?new Response(kept.get(u)):undefined,put:async(u,r)=>{kept.set(u,await r.arrayBuffer());}};
 const c={Response,Blob,Number,Object,caches:{keys:async()=>{if(broken)throw Error('blocked');return [...boxes];},delete:async n=>boxes.delete(n),open:async n=>{boxes.add(n);return box;}},fetch:async()=>{downloads++;return new Response('video-bytes',{status});},URL:{createObjectURL:b=>'blob:'+b.size}};
 vm.createContext(c);vm.runInContext(part+';this.open=motionSource;this.name=MOTION_CACHE;',c);return {c,boxes,again(){vm.runInContext('motionStore=null',c);},get downloads(){return downloads;}};}
test('the two animations are downloaded once and then opened from the phone',async()=>{const p=phone();assert.equal(await p.c.open('/a.mp4'),'blob:11');p.again();assert.equal(await p.c.open('/a.mp4'),'blob:11');assert.equal(p.downloads,1);assert.deepEqual([...p.boxes],[p.c.name]);});
test('a phone that cannot keep files, or a failed download, uses the plain address',async()=>{assert.equal(await phone({broken:true}).c.open('/a.mp4'),'/a.mp4');assert.equal(await phone({status:404}).c.open('/a.mp4'),'/a.mp4');});
test('the saved copy is renamed whenever an animation file changes',()=>{const h=createHash('sha256');for(const f of ['hug-motion.mp4','hold-hands-motion.mp4'])h.update(readFileSync(new URL('../public/'+f,import.meta.url)));assert.ok(source.includes("'our-place-motion-"+h.digest('hex').slice(0,12)+"'"));});
