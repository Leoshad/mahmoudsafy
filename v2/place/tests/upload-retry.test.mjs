import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('async function upload('),source.indexOf('async function command('));
function load(api){const c={api,setTimeout:(f)=>f(),Promise};vm.createContext(c);vm.runInContext(fn,c);return c.upload;}
test('an upload cut by the connection is retried once by itself',async()=>{
 let calls=0;const upload=load(async()=>{calls++;if(calls===1)throw new Error('network');return {id:'ok'};});
 assert.deepEqual(await upload('photos',{}),{id:'ok'});assert.equal(calls,2);
});
test('a refusal from the server is shown straight away, without retrying',async()=>{
 let calls=0;const upload=load(async()=>{calls++;const e=new Error('Choose a PDF up to 10 MB.');e.status=413;throw e;});
 await assert.rejects(upload('documents',{}),/10 MB/);assert.equal(calls,1);
});
