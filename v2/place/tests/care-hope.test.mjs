import test from 'node:test';import assert from 'node:assert/strict';import {initial} from '../domain.mjs';import {careSnapshot,careSeedFromEnv} from '../care.mjs';import {careDocumentHTML} from '../care-document.mjs';
const now=Date.parse('2026-12-25T09:00:00Z');
test('Real hope notes seed once with all their parts and stay out of the doctor file',()=>{const s=initial();
 const raw=Buffer.from(JSON.stringify({guide:[{kind:'hope',topic:'TOPIC',tone:'rose',grade:'Well established',title:'A hopeful note',body:'What we know.',you:'What it means.',action:'Ask this.',source:'One',url:'https://example.org/1',source2:'Two',url2:'https://example.org/2',newsOn:'2026-12-04',date:'2026-12-25'},{kind:'story',title:'A story',body:'Text.',tone:'nope'}]})).toString('base64');
 assert.equal(careSeedFromEnv(s,raw,now).added,2);assert.equal(careSeedFromEnv(s,raw,now).skipped,2);const v=careSnapshot(s,'Safy',now);const [h,t]=v.guide;
 assert.deepEqual([h.topic,h.tone,h.grade,h.you,h.source2,h.url2,h.newsOn],['TOPIC','rose','Well established','What it means.','Two','https://example.org/2','2026-12-04']);assert.equal(t.tone,'teal');
 assert.equal(careDocumentHTML(v,{who:'Safy',now}).includes('A hopeful note'),false);
 const bad=Buffer.from(JSON.stringify({guide:[{kind:'hope',title:'x',body:'y',url2:'javascript:alert(1)'}]})).toString('base64');assert.throws(()=>careSeedFromEnv(s,bad,now),/https/);});
