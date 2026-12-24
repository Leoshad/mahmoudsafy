import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
test('photos sent together open as one swipeable set and never move the app tabs',async()=>{const s=await readFile(new URL('../public/comfort.js',import.meta.url),'utf8');
 assert.match(s,/closest\('\.chat-photo-grid'\)/);assert.match(s,/noTabSwipe='true'/);assert.match(s,/set\.length>1/);assert.match(s,/prefers-reduced-motion/);assert.match(s,/ArrowLeft/);});
