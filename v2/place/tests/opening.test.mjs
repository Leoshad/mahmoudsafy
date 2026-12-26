import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),server=readFileSync(new URL('../server.mjs',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function openPlace('),app.indexOf("setTimeout(()=>{if(!openingFinished)$('#welcome-splash small')"));
async function open(outcomes){
 const waits=[],log=[];let i=0;
 const run=new Function('hooks',`let openingFinished=false,state=null;const {sync:raw,connect,error,setTimeout,done}=hooks;const sync=()=>raw().then(v=>{state=v;});function finishOpening(){if(openingFinished)return;openingFinished=true;done(state);}${source}openPlace();`);
 run({sync:async()=>{const o=outcomes[Math.min(i++,outcomes.length-1)];if(o instanceof Error)throw o;return o;},connect:()=>log.push('connect'),error:()=>log.push('error'),setTimeout:fn=>waits.push(fn),done:s=>log.push(s?'app':'login')});
 for(let k=0;k<12;k++){await new Promise(r=>setImmediate(r));waits.shift()?.();}
 return log;
}
const fail=status=>Object.assign(new Error('x'),status?{status}:{});
test('a dropped connection keeps the heart and retries instead of showing sign-in',async()=>{assert.deepEqual(await open([fail(),fail(502),fail(429),{who:'Mahmoud'}]),['connect','app']);});
test('a signed-out person still reaches the sign-in form',async()=>{assert.deepEqual(await open([fail(401)]),['login']);});
test('only the opening stylesheet blocks the first picture',()=>{const [head,body]=html.split('</head>');assert.deepEqual(head.match(/rel="stylesheet" href="[^"]+"/g),['rel="stylesheet" href="/opening.css"']);assert.ok(body.indexOf('id="welcome-splash"')<body.indexOf('href="/style.css"')&&body.indexOf('href="/balloon.css"')<body.indexOf('<header>'));assert.ok(server.includes("'/opening.css'"));});
