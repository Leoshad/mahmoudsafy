import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {riddleFor} from '../word.mjs';
const answers=readFileSync(new URL('../word-lists/answers-en.txt',import.meta.url),'utf8').trim().split('\n');
test('every English answer has a riddle that never gives the word away',()=>{
 for(const w of answers){const r=riddleFor(w,'en');assert.ok(r&&r.length>=8&&r.length<=60,w);assert.ok(!r.toLowerCase().includes(w)&&!r.toLowerCase().includes(w.slice(0,Math.max(4,w.length-2))),w+': '+r);}
 assert.equal(riddleFor('pizza','ar'),null);
});
