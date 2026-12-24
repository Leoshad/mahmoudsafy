/* Forever: one private question. All drawing and wording lives in a shadow root inside #forever.
   What Safy opens, holds or reads is kept on her own phone only (see keep()); only the answers she sends reach the server. */
'use strict';
(()=>{
const make=(t,c)=>{const n=document.createElement(t);if(c)n.className=c;return n;};
// The page forbids inline styles, so declared ones are applied through the style object.
function put(node,html){node.innerHTML=html.replace(/ style="/g,' data-s="');for(const n of node.querySelectorAll('[data-s]')){n.style.cssText=n.dataset.s;n.removeAttribute('data-s');}}
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let ctx,who=null,view='M',server=null,serverKey='',tabNow='',pend=0,editing=false,root=null,$=()=>null,tabButton=null,running=false;
const storeKey=()=>'our-place:forever:'+who+':'+(server?.id||'new');
const saved=()=>{try{return JSON.parse(localStorage.getItem(storeKey())||'{}');}catch{return {};}};
const keep=v=>{try{localStorage.setItem(storeKey(),JSON.stringify({...saved(),...v}));}catch{}};
const visible=()=>tabNow==='forever'&&!document.hidden&&!!server;
const answerKey=()=>server?.cards?.[0]||'';
let D={};
function read(){const v=server,l=saved();D={placed:v.placed,note:v.note||'',need:v.need,step:v.step,felt:v.felt,ans:v.ans,back:v.back,day:v.day,by:v.dayBy==='Mahmoud'?'M':v.dayBy?'S':'',ok:v.dayOk,n:v.ans?4:l.n||0,opened:!!v.ans&&l.opened===answerKey()};}
const nice=d=>new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);};
const left=d=>Math.round((new Date(d+'T12:00')-new Date(today()+'T12:00'))/864e5);

/* ---------- the stage ---------- */
const M=[['AUG'],['SEP'],['OCT'],['NOV'],['DEC']],WD=['You.',' Me.',' One home.',' One life.'];
let cv,g,phase='',h=0,hold=false,last=0,W=1,H=1,cx=0,cy=0,dp=1,parts=[],dust=[],burst=0,tm=[],wv=0,mg=0,cur=-1,ac;
let snd=true;try{snd=localStorage.getItem('our-place:forever-sound')!=='off';}catch{}
const lock='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const priv=`<div><div class="pr">${lock}Private. He sees only what you send.</div></div>`;
const again='<div><button class="no sm" id="so">Start over</button></div>';
const buzz=v=>{try{navigator.vibrate&&navigator.vibrate(v);}catch{}};
const later=(f,ms)=>tm.push(setTimeout(f,ms)),clear=()=>{tm.forEach(clearTimeout);tm=[];};
function tone(f,d=0,v=.05){if(!snd)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume();const t=ac.currentTime+d;for(const[m,k]of[[1,1],[2,.22],[3.01,.07]]){const o=ac.createOscillator(),q=ac.createGain();o.frequency.value=f*m;q.gain.setValueAtTime(0,t);q.gain.linearRampToValueAtTime(v*k,t+.03);q.gain.exponentialRampToValueAtTime(.0001,t+2.6);o.connect(q).connect(ac.destination);o.start(t);o.stop(t+2.7)}}catch(_){}}
// iPhone only lets sound start from a real touch.
const unlock=()=>{if(!snd)return;try{ac=ac||new(window.AudioContext||webkitAudioContext)();ac.resume();}catch{}};
const NT=[261.6,329.6,392,493.9],chord=()=>[261.6,329.6,392,523.3,659.3].forEach((f,i)=>tone(f,i*.13,.055));
let tq;function say(a,b,o={}){clearTimeout(tq);$('tx').className='o';tq=setTimeout(()=>{$('q').textContent='';$('a').className=o.c||'';$('a').textContent=a;$('b').className='';$('b').textContent=b;$('tx').className='';},260);}
let SP=[],WW=[];const measure=()=>{SP.forEach(e=>e.style.width='');const k=$('tw').className==='lit'?.66:1;WW=SP.map(e=>e.getBoundingClientRect().width/k);};
const mode=m=>{$('tw').className=m;$('st').dataset.m=m;};
const wv4=[0,0,0,0];function words(f){for(let i=0;i<4;i++){const v=Math.max(0,Math.min(1,f(i)));if(v===wv4[i]&&words.ok)continue;wv4[i]=v;const e=SP[i],L=e.children,n=L.length,k=v*v*(3-2*v);e.style.width=WW[i]*k+'px';for(let j=0;j<n;j++){const x=Math.max(0,Math.min(1,(v*1.7-j/n*.7))),o=x*x*(3-2*x);L[j].style.opacity=o;L[j].style.transform=`translateY(${(1-o)*9}px)`;L[j].style.filter=o<.99?`blur(${(1-o)*5}px)`:'none'}}words.ok=1}
let dq=0,closed=0,nud=0,bp=0,auto=0;function fly(dy,sc){const p=$('ph');p.getAnimations().forEach(a=>a.cancel());if(!RM)p.animate([{transform:`translateY(${dy}px) scale(${sc})`,opacity:.2,color:'#ffe3b4'},{opacity:1,offset:.25},{transform:'none',opacity:1}],{duration:1700,easing:'cubic-bezier(.45,0,.2,1)'})}
const nudge=()=>{nud=1;buzz(12);tone(NT[3],0,.03);const b=$('go');if(b){b.classList.remove('glow');void b.offsetWidth;b.classList.add('glow');}};
const foot=(x,slow)=>{const f=$('ft');f.className='';put(f,x);if(slow)f.className='slow';for(const t of f.querySelectorAll('textarea')){const d=saved()['draft-'+t.id];if(d&&!t.value)t.value=d;t.addEventListener('input',()=>keep({['draft-'+t.id]:t.value}));}};
const on=(i,f)=>{$(i).onclick=f;};
// Two taps for anything that removes something from the other person's side.
const sure=(i,f)=>{const b=$(i),label=b.textContent;let armed=false;b.onclick=()=>{if(armed)return f(b);armed=true;b.textContent='Tap again to confirm';setTimeout(()=>{armed=false;if(b.isConnected)b.textContent=label;},3500);};};
const card=(name,rose)=>`<div class="nt"><b${rose?' style="color:#DEA6C0"':''}>${name}</b><p id="nn" dir="auto" style="color:#f0edf0;font-style:normal"></p></div>`;
const area=(id,ph,max)=>`<textarea id="${id}" dir="auto" maxlength="${max}" placeholder="${ph}" aria-label="${ph}"></textarea>`;
const val=id=>{const v=$(id).value.trim();if(!v){$(id).placeholder='Write it here first';$(id).focus();}return v;};
// Every answer waits for the server before anything on screen says it was sent.
async function act(button,type,data,patch){
 if(pend)return false;pend++;if(button)button.disabled=true;
 try{await ctx.command(type,data||{});Object.assign(D,patch||{});try{await ctx.sync();}catch{}return true;}
 catch(e){if(button?.isConnected)button.disabled=false;const b=$('b');b.className='err';b.textContent=e.status?e.message:'Not sent. Check your connection and try again.';return false;}
 finally{pend--;}
}
function show(){
 if(!root||!server)return;clear();closePaper();$('pp').className=view==='S'&&!saved().paper?'on':'';mode('');
 dq=closed=D.ans&&(view==='S'||D.opened)?1:0;$('lt').hidden=true;letterDone=null;hold=false;h=0;cur=-1;view==='S'?her():him();
}
function dayUI(me){
 phase='lit';mode(D.ok?'':'lit');const other=me==='S'?'Mahmoud':'Safy',T=D.ok?nice(D.day):'',n=D.day?left(D.day):0;
 const sub=D.ok?(n>1?n+' days to go.':n===1?'Tomorrow.':n===0?'Today.':'Our day.'):D.day?(D.by===me?`You picked ${nice(D.day)}. Waiting for ${other}.`:`${other} picked ${nice(D.day)}.`):me==='S'?'He can see it. Pick a day to talk.':'Safy said it.';
 say(T,sub);const back=me==='S'?'<button class="no sm" id="bk">Take it back</button>':'';
 const pick=`<div class="row"><div class="dw${D.day?'':' e'}"><input type="date" id="dt" min="${today()}" aria-label="Pick a day to talk" value="${D.day}"><i>${D.day?'':'Pick a day'}</i></div><button class="go" id="sd" hidden>Send</button>${back}</div>`;
 const row=D.ok?(back?`<div class="row">${back}</div>`:''):D.day&&D.by!==me?'<div class="row"><button class="go" id="ys">Yes, this day</button><button class="no" id="an">Another day</button></div>':pick;
 foot((me==='S'?card('Mahmoud left this for you'):`<div class="cap">${D.ok||D.day?'':'Pick a day to talk. She agrees to it too.'}</div>`)+row);
 if($('nn')){$('nn').textContent=D.note;const c=$('nn').parentNode;c.setAttribute('role','button');c.tabIndex=0;c.onclick=()=>letter();c.onkeydown=e=>{if(e.key==='Enter')letter();};}
 if($('dt')){const i=$('dt'),w=i.parentNode,s=$('sd'),paint=()=>{const v=i.value;w.classList.toggle('e',!v);w.querySelector('i').textContent=v?'':'Pick a day';const ready=!!v&&v>=today()&&v!==D.day;s.hidden=!ready;if($('bk'))$('bk').hidden=ready;};
  i.oninput=i.onchange=paint;
  on('sd',async()=>{const v=i.value;if(await act(s,'forever.day',{day:v},{day:v,by:me,ok:false}))dayUI(me);});}
 if($('ys'))on('ys',async()=>{if(await act($('ys'),'forever.day.yes',{day:D.day},{ok:true})){boom(120);burst=1;chord();dayUI(me);}});
 if($('an'))on('an',async()=>{if(await act($('an'),'forever.day.no',{},{day:'',by:''}))dayUI(me);});
 if($('bk'))sure('bk',async b=>{if(await act(b,'forever.back',{},{ans:false,day:'',by:'',ok:false,back:true}))show();});
}
function her(){
 if(D.ans){dayUI('S');return;}
 phase='idle';
 if(D.need&&!D.felt){
  if(D.step){say('He heard you.','No rush. Only you know when it’s real.');foot(card('Mahmoud will')+'<button class="go rose" id="fl" style="margin-top:10px">I felt it</button>');$('nn').textContent=D.step;on('fl',async()=>{if(await act($('fl'),'forever.felt',{},{felt:true})){boom(40);tone(NT[2]);ask();}});}
  else{say('He has your words.','You’ll see here what he does with them.');foot('<div><button class="no" id="cw">Change my words</button></div>'+priv);on('cw',()=>needUI());}
  return;
 }
 if(D.n){say('','');mode('sen');foot(`<div class="cap">${D.n>=4?'Still yours. Hold the heart.':'Hold to go on'}</div>`+again+priv);on('so',startOver);return;}
 say('For you, Safy.',saved().paper?'Hold the heart. Don’t let go.':'Open the gold paper first.');foot(priv);
}
// Hers to replay as often as she likes until she answers; only her own phone knows.
function startOver(){if(D.ans||pend)return;keep({n:0});D.n=0;dq=0;nud=0;words.ok=0;buzz(20);tone(NT[0]);show();}
function ask(){clear();hold=false;h=0;cur=-1;phase='ask';foot('');later(question,350);}
function question(){phase='choose';buzz([20,60,30]);say('','');mode('sen');choices(true);}
function choices(slow){
 foot('<button class="go" id="go">Let’s make it real</button><div class="row"><button class="no" id="nd">I need something first</button><button class="no" id="no">Keep it to myself</button></div>'+again,slow);
 on('go',yes);on('so',startOver);on('nd',()=>needUI());
 on('no',()=>{phase='wait';mode('');say('Kept.','Only you know. Nothing was sent.');foot('');later(show,2800);});
}
async function yes(){
 const b=$('go'),y=b.getBoundingClientRect().top-$('tw').getBoundingClientRect().bottom+58;
 if(!await act(b,'forever.yes',{},{ans:true,need:'',step:'',felt:false,day:'',by:'',ok:false,back:false,n:4}))return;
 buzz(30);tone(NT[1]);phase='lit';closed=0;clear();say('','');mode('lit');fly(y,.58);foot('');later(()=>letter(()=>dayUI('S')),5200);
}
function close(){closed=1;burst=1;buzz([60,60,140]);boom(150);chord();}
function needUI(){
 mode('');phase='need';say('Tell him what.','He’ll answer with what he’ll do.');
 foot(area('nt','I need…',400)+'<div class="row"><button class="go" id="sn">Send</button><button class="no" id="bc">Back</button></div>');if(D.need&&!$('nt').value)$('nt').value=D.need;
 on('bc',()=>{if(D.need)show();else{phase='choose';say('','');mode('sen');choices();}});
 on('sn',async()=>{const v=val('nt');if(!v)return;if(await act($('sn'),'forever.need',{text:v},{need:v,step:'',felt:false,back:false})){keep({'draft-nt':''});boom(30);tone(NT[0]);show();}});
}
function him(){
 if(!D.placed||editing){
  phase='draft';say(D.placed?'Your letter to her.':'Before she sees it.','Write what opens when she’s ready.');
  foot(area('mn','Write to her…',600)+(D.placed?'<div class="row"><button class="go" id="pl">Save</button><button class="no" id="ce">Back</button></div>':'<button class="go" id="pl" style="margin-top:2px">Place it in her tab</button>'));
  if(!$('mn').value)$('mn').value=D.note;if(D.placed)on('ce',()=>{editing=false;show();});
  on('pl',async()=>{const v=val('mn');if(!v)return;if(await act($('pl'),'forever.place',{note:v},{placed:true,note:v})){keep({'draft-mn':''});editing=false;boom(40);tone(NT[0]);tone(NT[2],.2);show();}});
  return;
 }
 if(D.ans){if(!D.opened){phase='open';auto=0;buzz([40,80,40]);tone(NT[0]);say('Safy is ready.','');foot('');later(()=>{auto=1;},1900);return;}dayUI('M');return;}
 phase='him';
 if(D.need&&!D.felt){
  if(D.step){say('She has your word.','Now do it. She’ll tell you when she feels it.');foot(card('You will'));$('nn').textContent=D.step;}
  else{say('She wrote to you.','She needs this first.');foot(card('Safy',true)+'<button class="go rose" id="hr" style="margin-top:10px">I hear you</button>');$('nn').textContent=D.need;
   on('hr',()=>{const need=D.need;say('What will you do?','One real thing. Not a promise.');foot(area('sp','I will…',400)+'<button class="go rose" id="ss" style="margin-top:2px">Send it to her</button>');
    on('ss',async()=>{const v=val('sp');if(!v)return;if(await act($('ss'),'forever.step',{text:v,need},{step:v})){keep({'draft-sp':''});boom(30);tone(NT[1]);show();}});});}
  return;
 }
 if(D.felt)say('She felt it.','It’s with her again.');else if(D.back)say('She took a step back.','That’s hers to do. It stays with her.');else say('It’s with her now.','You’ll see her answer, not her visits.');
 foot('<div class="row"><button class="no" id="en">Change my note</button><button class="no" id="wd">Take it back</button></div>');
 on('en',()=>{editing=true;show();});sure('wd',async b=>{if(await act(b,'forever.withdraw',{},{placed:false,need:'',step:'',felt:false,back:false}))show();});
}
function openHis(){hold=false;h=0;D.opened=true;keep({opened:answerKey()});phase='lit';closed=0;say('','');mode('lit');fly(210,.3);foot('');later(()=>dayUI('M'),4600);}

/* ---------- the gold paper ---------- */
let sr=11;const sRnd=()=>(sr=(sr*16807)%2147483647)/2147483647;
function ragged(w,h,a,st){sr=11;const P=[],L=[[0,0,w,0],[w,0,w,h],[w,h,0,h],[0,h,0,0]];for(const[x0,y0,x1,y1]of L){const n=Math.round(Math.hypot(x1-x0,y1-y0)/st);let k=0;for(let i=0;i<n;i++){const t=i/n;k=k*.8+(sRnd()-.5)*a;const c=x0+x1+i*st,bite=2.2*Math.sin(c/23)*Math.sin(c/61+1)+1.200*Math.sin(c/9),nx=(y1-y0)/Math.hypot(x1-x0,y1-y0),ny=-(x1-x0)/Math.hypot(x1-x0,y1-y0),o=k-bite;P.push([(x0+(x1-x0)*t+nx*o).toFixed(1),(y0+(y1-y0)*t+ny*o).toFixed(1)])}}return'M'+P.map(p=>p.join(' ')).join('L')+'Z'}
const text=t=>{const n=document.createElement('i');n.textContent=t;return n.innerHTML;};
function closePaper(){$('pw').hidden=true;}
function openPaper(){
 unlock(); keep({paper:1});$('pp').className='';$('pw').hidden=false;const W0=$('sh').offsetWidth,H0=$('sh').offsetHeight,p=ragged(W0-16,H0-16,2.6,3.5),A=server.agreement;sr=5;
 const fib=Array.from({length:46},()=>{const x=sRnd()*(W0-50)+10,y=sRnd()*(H0-40)+10,l=10+sRnd()*46;return`M${x|0} ${y|0}q${l/2|0} ${(sRnd()*5-2.5).toFixed(1)} ${l|0} 0`}).join('');
  put($('sh'),`<svg aria-hidden="true"><defs><linearGradient id="g1" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#f3e2b8"/><stop offset=".3" stop-color="#dcbb78"/><stop offset=".52" stop-color="#f6e8c4"/><stop offset=".8" stop-color="#cfa762"/><stop offset="1" stop-color="#b98a45"/></linearGradient><filter id="b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter><filter id="b2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter><clipPath id="cp"><path d="${p}"/></clipPath></defs><g transform="translate(8 8)"><path class="em" d="${p}" fill="none" stroke="#f0913a" stroke-width="12" filter="url(#b1)"/><path d="${p}" fill="url(#g1) #e3c384"/><g clip-path="url(#cp)"><path d="${fib}" stroke="#a8742a" stroke-opacity=".17" fill="none"/><rect x="0" y="${H0/3|0}" width="100%" height="1" fill="#8f5c1e" opacity=".22"/><rect x="0" y="${H0*2/3|0}" width="100%" height="1" fill="#8f5c1e" opacity=".22"/><path d="${p}" fill="none" stroke="#5a2c0c" stroke-width="17" filter="url(#b2)" opacity=".8"/><path d="${p}" fill="none" stroke="#241006" stroke-width="4"/></g><path class="em" d="${p}" fill="none" stroke="#ffb347" stroke-width="1.500"/></g></svg><div id="pt"><div class="d">${text(A.date)}</div><h2>What we agreed</h2><div class="q">“${text(A.ask)}”</div><div class="w">Mahmoud</div><div class="q y">“${text(A.reply)}”</div><div class="w">Safy</div><hr><ol><li data-n="1"><b>Hold the heart.</b> Let it finish.</li><li data-n="2"><b>Let’s make it real</b> is a serious step. Press it only when you mean it. He sees it right away, and there’s no Start over after that.</li><li data-n="3"><b>Need something first?</b> Tell him what. Or keep it to yourself.</li><li data-n="4"><b>No deadline.</b> He sees only what you send, never that you opened this.</li></ol><button id="pc">Go to the heart</button></div>`);
 $('pc').onclick=leavePaper;$('pc').focus({preventScroll:true});tone(NT[2]);tone(NT[3],.2);buzz(20);
}
function leavePaper(){closePaper();if(phase==='idle'&&view==='S'&&!D.n)show();}
let letterDone=null;const letter=done=>{letterDone=done||null;if(!D.note)ctx.sync().catch(()=>{});$('lp').textContent=D.note;$('lt').hidden=false;$('lc').focus({preventScroll:true});};
function boom(n){for(let i=0;i<n;i++){const a=Math.random()*6.283,v=60+Math.random()*250;parts.push({x:cx+Math.cos(a)*118,y:cy+Math.sin(a)*118,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,r:1+Math.random()*2.6,c:Math.random()<.6?'255,214,150':'236,150,176'});}}
const can=()=>phase==='idle'&&!(D.need&&!D.felt);
const down=e=>{unlock();if(e.clientX!=null){const q=$('h').getBoundingClientRect(),x=e.clientX-q.left-145,y=e.clientY-q.top-145;if(x<0&&y<30&&Math.hypot(x,y)>88&&view==='S'&&D.n>=4&&/choose|idle/.test(phase)&&!(D.need&&!D.felt)){nudge();return;}}if(!can())return;e.preventDefault?.();hold=true;};
const up=()=>{if(hold&&phase==='idle'&&D.n<4){foot('<div class="cap">Hold to go on</div>'+(D.n?again:'')+priv);if(D.n)on('so',startOver);}hold=false;cur=-1;};
function size(){if(!root||tabNow!=='forever')return;const st=$('st'),typing=root.activeElement?.tagName==='TEXTAREA';if(!typing)$('wr').className=st.clientHeight<592?'short':'';measure();words.ok=0;dp=Math.min(3,devicePixelRatio||1);const r=st.getBoundingClientRect(),q=$('h').getBoundingClientRect();if(!r.width)return;W=r.width;H=r.height;cv.width=W*dp;cv.height=H*dp;cx=q.left-r.left+145;cy=q.top-r.top+145;dust=Array.from({length:46},()=>({x:Math.random()*W,y:Math.random()*H,r:.4+Math.random()*1.3,s:4+Math.random()*13,a:Math.random()*6.28}));}
const N=5,TP=2*Math.PI;
function gem(x,y,k,T){g.save();g.translate(x,y);g.scale(k,k);g.shadowColor='rgba(255,240,215,.95)';g.shadowBlur=18*dp;g.fillStyle='#fffaf0';g.beginPath();g.moveTo(-13,-4);g.lineTo(-7,-12);g.lineTo(7,-12);g.lineTo(13,-4);g.lineTo(0,12);g.closePath();g.fill();g.shadowBlur=0;
 for(const[c,p]of[['#f3d9e4',[-13,-4,-5,-4,0,12]],['#ffe9c4',[5,-4,13,-4,0,12]],['#ffffff',[-5,-4,5,-4,0,12]],['#f9e6cf',[-7,-12,-5,-4,-13,-4]],['#f1dbe8',[7,-12,5,-4,13,-4]]]){g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(p[2],p[3]);g.lineTo(p[4],p[5]);g.fill()}
 const s=RM?.6:Math.pow(Math.max(0,Math.sin(T*1.5)),6);g.strokeStyle=`rgba(255,250,235,${s})`;g.lineWidth=1.2;const L=4+s*9;g.beginPath();g.moveTo(9-L,-10);g.lineTo(9+L,-10);g.moveTo(9,-10-L);g.lineTo(9,-10+L);g.stroke();g.restore()}
function frame(t){if(!running)return;const dt=Math.min(.05,(t-last)/1000||0);last=t;
 if(phase=='open'?auto:can()&&hold){if(phase=='idle'&&D.n<4&&cur!=D.n){cur=D.n;if(!cur)say('','');mode('sen');tone(NT[cur]);buzz(14);foot(priv)}if(phase=='open'&&$('tw').className!='sen'){say('','');mode('sen');foot('')}h+=dt/(phase=='open'?4.2:D.n<4?2.3:1.5);if(h>=1){if(phase=='open')openHis();else if(D.n<4){D.n++;keep({n:D.n});h=0;boom(10);if(D.n>=4)ask()}else ask()}}else{const h0=h;h=Math.max(0,h-dt*1.1);if(h0>0&&!h&&!hold&&phase=='idle'&&!D.n&&$('tw').className=='sen')show()}
 nud=Math.max(0,nud-dt*1.1);{const T1=phase=='lit'?1:phase=='open'?h*5-4:view=='S'&&D.n>=4&&!(D.need&&!D.felt)&&/choose|idle|ask/.test(phase)?.7+.035*Math.sin(t/700)+.22*Math.sin(nud*Math.PI):0,d=Math.max(0,T1)-dq,sp=dt*(phase=='lit'?.2:.5);dq+=Math.abs(d)<sp?d:Math.sign(d)*sp;if(phase=='lit'&&dq>=.999&&!closed)close()}
 words(i=>phase=='lit'||view=='M'&&phase!='open'?1:phase=='open'?(h*5-i)/.75:i<D.n||phase=='choose'?1:i==D.n&&phase=='idle'?h/.75:0);
 burst=Math.max(0,burst-dt*.8);const lit=phase=='lit';mg+=((lit&&closed?1:0)-mg)*Math.min(1,dt*(lit?1.6:5));
 const n=view=='S'?(D.placed?D.n:0):phase=='draft'?0:phase=='open'?0:4,rose=D.need&&!D.felt&&!D.ans,big=/choose|ask|need/.test(phase);
 const tg=lit?1:big?.75:phase=='open'?.25+h*.7:n*.13+h*.2;wv+=(tg-wv)*Math.min(1,dt*3.5);const warm=wv,T=t/1000,beat=RM?0:(bp=(bp+dt/1.45)%1,Math.exp(-Math.pow((bp-.12)/.055,2))+.5*Math.exp(-Math.pow((bp-.34)/.07,2)));
 g.setTransform(dp,0,0,dp,0,0);g.clearRect(0,0,W,H);
 const R=190+warm*170+beat*10,q=g.createRadialGradient(cx,cy,10,cx,cy,R);q.addColorStop(0,`rgba(${190+warm*50},${95+warm*50},${110-warm*10},${.2+warm*.27+burst*.3})`);q.addColorStop(1,'rgba(120,60,70,0)');g.fillStyle=q;g.fillRect(0,0,W,H);
 for(const d of dust){if(!RM){d.y-=d.s*dt*(1+warm*3);if(d.y<-4){d.y=H+4;d.x=Math.random()*W}}g.fillStyle=`rgba(255,225,190,${(.16+warm*.4)*(.6+.4*Math.sin(T+d.a))})`;g.beginPath();g.arc(d.x+Math.sin(T*.5+d.a)*6,d.y,d.r,0,7);g.fill()}
 g.lineCap='round';const gap=.13*(1-mg),pulse=RM?1:.5+.5*Math.sin(T*2.4);
 for(let i=0;i<N;i++){const a0=-Math.PI/2+i*TP/N+gap/2,a1=a0+TP/N-gap,dec=i==4;
  let f=dec?dq:i<n?1:phase=='open'?Math.min(1,Math.max(0,h*5-i)):phase=='idle'&&i==n?h:0;if(lit&&!dec)f=1;
  g.lineWidth=5;g.strokeStyle='rgba(255,235,220,.11)';g.beginPath();g.arc(cx,cy,130,a0,a1);g.stroke();
  if(f>0){const e=(i<n||lit)&&!dec?a1:a0+(a1-a0)*f;g.lineWidth=5+mg*2;g.shadowColor='rgba(255,190,120,.9)';g.shadowBlur=15*dp;const c=[232+mg*18,180+mg*30,140+mg*5];g.strokeStyle=`rgb(${c})`;g.beginPath();g.arc(cx,cy,130,a0,Math.max(a0+.001,e));g.stroke();g.shadowBlur=0}
  if(dec&&!lit){g.shadowColor='rgba(236,130,170,.9)';g.shadowBlur=rose?12*pulse*dp:0;g.strokeStyle=rose?`rgba(236,150,184,${.45+.55*pulse})`:`rgba(255,214,150,${n>=4?.35+.45*pulse:.3})`;g.lineWidth=rose?3.4:n>=4?2.4:1.4;g.beginPath();g.arc(cx,cy,130,a0,a1);g.stroke();g.shadowBlur=0}
  const m=-Math.PI/2+(i+.5)*TP/N;g.font='600 10px FvSans,system-ui';g.textAlign='center';g.textBaseline='middle';const al=(1-mg)*(dec?(rose||n>=4?1:.4):.4+.55*f);g.fillStyle=dec?(rose?`rgba(240,170,198,${al})`:`rgba(255,220,165,${al})`):`rgba(225,205,210,${al})`;g.fillText(M[i][0],cx+Math.cos(m)*110,cy+Math.sin(m)*110)}
 if(mg>.55)gem(cx,cy-131,Math.min(1,(mg-.55)/.4),T);
 parts=parts.filter(o=>o.l>0);for(const o of parts){o.x+=o.vx*dt;o.y+=o.vy*dt;o.vx*=.97;o.vy=o.vy*.97+14*dt;o.l-=dt*.5;g.fillStyle=`rgba(${o.c},${Math.max(0,o.l)})`;g.beginPath();g.arc(o.x,o.y,o.r,0,7);g.fill()}
 $('hi').style.transform=`scale(${.9+warm*.1+beat*.03+burst*.12-(hold?.03:0)})`;$('hi').style.filter=`brightness(${.74+warm*.34}) saturate(${.8+warm*.3})`;
 requestAnimationFrame(frame)}
function sound(){put($('snd'),'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/>'+(snd?'<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>':'<path d="M17 9.5l5 5M22 9.5l-5 5"/>')+'</svg>');$('snd').setAttribute('aria-pressed',String(snd));}
function build(){
 const section=document.getElementById('forever');if(!section||root)return;
 const host=make('div');host.style.height='100%';host.setAttribute('data-no-tab-swipe','');root=host.attachShadow({mode:'open'});$=i=>root.getElementById(i);
 put(root,`<link rel="stylesheet" href="/forever.css"><div id="wr" style="visibility:hidden"><div id="st"><canvas id="cv"></canvas><button id="snd" aria-label="Sound"></button><div id="lt" role="dialog" aria-modal="true" aria-label="Letter from Mahmoud" hidden><div><small>From Mahmoud</small><p id="lp" dir="auto"></p><button id="lc">Close</button></div></div><button id="pp" aria-label="Open our agreement"><svg viewBox="0 0 58 58" aria-hidden="true"><defs><radialGradient id="pgr"><stop offset="0" stop-color="#ffc766" stop-opacity=".75"/><stop offset="1" stop-color="#ff9d3c" stop-opacity="0"/></radialGradient><linearGradient id="pgo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".45" stop-color="#f0c264"/><stop offset="1" stop-color="#c98b32"/></linearGradient></defs><circle class="pg" cx="29" cy="30" r="29" fill="url(#pgr)"/><g class="pb" transform="rotate(-7 29 30)"><path d="M18 14l6 1 5-1 6 1 5-1 .5 8-1 6 1 7-.5 10-6-1-5 1.500-6-1-5 .5-.5-9 .8-7-.8-7z" fill="url(#pgo) #e7bd66" stroke="#8a4a12" stroke-width="1.300" stroke-linejoin="round"/><path d="M23 22h13M23 26.500h13M23 31h8" stroke="#8a5a1e" stroke-width="1.300" stroke-linecap="round"/><path d="M33.500 39.500c-3.400-2.200-4-3.600-4-4.800a2 2 0 0 1 4-.6 2 2 0 0 1 4 .6c0 1.200-.6 2.600-4 4.800z" fill="#a8274f"/></g>${[[16,-6,0],[25,4,.5],[36,-3,1],[42,7,1.500]].map(([x,d,t])=>`<circle class="sp" cx="${x}" cy="16" r="1.300" fill="#ffd98c" style="--x:${d}px;animation-delay:${t}s"/>`).join('')}</svg></button><div id="tw"><div id="sent" aria-hidden="true"></div><div id="ph">Let’s make it real.</div><div id="tx" aria-live="polite"><div id="q"></div><div id="a"></div><div id="b"></div></div></div><button id="h" aria-label="Hold the heart"><img id="hi" src="/heart.webp" alt="" draggable="false"></button><div id="ft"></div></div><div id="pw" role="dialog" aria-modal="true" aria-label="Our agreement" hidden><div id="sh"></div></div></div>`);
 section.append(host);cv=$('cv');g=cv.getContext('2d');
 $('sent').innerHTML=WD.map(w=>'<span>'+[...w].map(c=>'<i>'+c+'</i>').join('')+'</span>').join(''); SP=[...$('sent').children];
 const link=root.querySelector('link'),ready=()=>{$('wr').style.visibility='';size();};link.onload=ready;link.onerror=ready;document.fonts?.ready.then(size);
 $('pp').onclick=openPaper;$('pw').onclick=e=>{if(e.target===$('pw'))leavePaper();};
 $('lc').onclick=()=>{$('lt').hidden=true;const f=letterDone;letterDone=null;f?.();};
 $('snd').onclick=()=>{snd=!snd;try{localStorage.setItem('our-place:forever-sound',snd?'on':'off');}catch{}sound();};sound();
 const b=$('h');b.addEventListener('pointerdown',e=>{try{b.setPointerCapture(e.pointerId);}catch{}down(e);});for(const k of ['pointerup','pointercancel'])b.addEventListener(k,up);b.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
 b.oncontextmenu=e=>e.preventDefault();b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)down({});}};b.onkeyup=up;b.onblur=up;
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pw').hidden)leavePaper();});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(size).observe($('st'));
}
function wake(){const next=visible();if(next===running)return;running=next;if(running){last=0;requestAnimationFrame(frame);}else{hold=false;}}

/* ---------- the tab button ---------- */
const news=()=>!!server&&!!server.by&&server.by!==who&&server.rev>(saved().rev||0);
function paintTab(){
 const nav=document.querySelector('#our-place-trial nav');if(!nav)return;
 if(!server){tabButton?.remove();tabButton=null;nav.classList.remove('has-forever');return;}
 if(!tabButton){tabButton=make('button','forever-tab');tabButton.type='button';tabButton.dataset.tab='forever';tabButton.innerHTML='<svg viewBox="15 11 28 38" aria-hidden="true"><defs><linearGradient id="fvpgo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset=".45" stop-color="#f0c264"/><stop offset="1" stop-color="#c98b32"/></linearGradient></defs><path d="M18 14l6 1 5-1 6 1 5-1 .5 8-1 6 1 7-.5 10-6-1-5 1.500-6-1-5 .5-.5-9 .8-7-.8-7z" fill="url(#fvpgo) #e7bd66" stroke="#8a4a12" stroke-width="1.300" stroke-linejoin="round"/><path d="M23 22h13M23 26.500h13M23 31h8" stroke="#8a5a1e" stroke-width="1.300" stroke-linecap="round"/><path d="M33.500 39.500c-3.400-2.200-4-3.600-4-4.800a2 2 0 0 1 4-.6 2 2 0 0 1 4 .6c0 1.200-.6 2.600-4 4.800z" fill="#a8274f"/></svg>';tabButton.append('Forever');tabButton.onclick=()=>ctx.goto('forever');nav.append(tabButton);nav.classList.add('has-forever');}
 const fresh=news()&&tabNow!=='forever';tabButton.classList.toggle('is-new',fresh);tabButton.setAttribute('aria-label',fresh?'Forever, something new':'Forever');
}
// Her answer opens by itself on his screen, unless he is in the middle of something.
function free(){return !document.hidden&&['chat','space','care'].includes(tabNow||'chat')&&!document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')&&!document.getElementById('compose')?.value.trim();}
function sync(state){
 const changedUser=who!==state.who;who=state.who;view=who==='Safy'?'S':'M';const before=server;server=state.forever||null;
 if(changedUser){serverKey='';editing=false;}
 if(!server){if(before&&tabNow==='forever')ctx.goto('chat');serverKey='';if(root)clear();paintTab();wake();return;}
 build();const key=who+JSON.stringify(server),changed=key!==serverKey,answered=!changedUser&&before&&!before.ans&&server.ans;serverKey=key;
 // Her letter arrives together with her answer, while that answer is still on its way back here.
 D.note=server.note||'';if(root&&!$('lt').hidden)$('lp').textContent=D.note;
 if(changed&&!pend){const typing=root.activeElement?.tagName==='TEXTAREA'&&before&&before.need===server.need&&before.ans===server.ans&&before.placed===server.placed;read();if(tabNow==='forever'&&!typing)show();}
 if(tabNow==='forever'&&!document.hidden)keep({rev:server.rev});
 paintTab();wake();
 if(answered&&view==='M'&&tabNow!=='forever'&&free())ctx.goto('forever');
}
function tab(next){
 const entering=next==='forever'&&tabNow!=='forever',leaving=next!=='forever'&&tabNow==='forever';tabNow=next;
 if(leaving){clear();if(root){closePaper();$('lt').hidden=true;}editing=false;}
 if(entering&&server){build();read();keep({rev:server.rev});show();requestAnimationFrame(size);}
 paintTab();wake();
}
function reset(){clear();server=null;who=null;serverKey='';editing=false;tabNow='';D={};if(root){root.host.remove();root=null;$=()=>null;}paintTab();wake();}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&tabNow==='forever'&&server){keep({rev:server.rev});paintTab();if(phase==='open'&&!auto)show();}wake();});

/* ---------- the two cards in Our Chat ---------- */
const RING=`<svg class="ic ring" viewBox="0 0 48 50" aria-hidden="true"><defs><linearGradient id="au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3cd"/><stop offset=".35" stop-color="#e2b060"/><stop offset=".6" stop-color="#fbe3a6"/><stop offset="1" stop-color="#b57a34"/></linearGradient></defs><circle class="aura" cx="24" cy="28" r="21" fill="#ffc67a"/><path class="arc" stroke="url(#au) #e2b060" style="--i:0" d="M25.36 11.05A17 17 0 0 1 39.70 21.47" pathLength="1"/><path class="arc" stroke="url(#au) #e2b060" style="--i:1" d="M40.54 24.06A17 17 0 0 1 35.06 40.91" pathLength="1"/><path class="arc" stroke="url(#au) #e2b060" style="--i:2" d="M32.86 42.51A17 17 0 0 1 15.14 42.51" pathLength="1"/><path class="arc" stroke="url(#au) #e2b060" style="--i:3" d="M12.94 40.91A17 17 0 0 1 7.46 24.06" pathLength="1"/><path class="arc" stroke="url(#au) #e2b060" style="--i:4" d="M8.30 21.47A17 17 0 0 1 22.64 11.05" pathLength="1"/><circle class="full" stroke="url(#au) #e2b060" cx="24" cy="28" r="17"/><g class="hb"><image href="/heart.webp" x="14.500" y="20.600" width="19" height="16.300"/></g><g class="dia"><path d="M19.200 5.200h9.600l3 3.600L24 16.500l-7.800-7.700z" fill="#dfe8fa"/><path d="M19.200 5.200L21 8.800h-4.800zM28.800 5.200L27 8.800h4.800z" fill="#c3cfe9"/><path d="M19.200 5.200h9.600L27 8.800h-6z" fill="#fff"/><path d="M21 8.800h6l-3 7.700z" fill="#fff"/><path d="M27 8.800h4.800L24 16.500z" fill="#b9c6e4"/></g><path class="gl" d="M31 0c.4 4.200 1.300 5.100 5.500 5.500-4.200.4-5.100 1.300-5.500 5.500-.4-4.200-1.300-5.100-5.500-5.500 4.200-.4 5.100-1.300 5.500-5.500z" fill="#fff"/></svg>`;
function calHTML(day){const d=new Date(day+'T12:00'),mo=x=>x.toLocaleDateString('en-GB',{month:'short'}).toUpperCase(),L=[];for(let k=0;k<3;k++){const x=new Date(d);x.setDate(x.getDate()-(k==2?1:[41,17][k]));L.push(`<div class="leaf f" style="--k:${k}"><i>${mo(x)}</i><b>${x.getDate()}</b></div>`)}
 return `<div class="ic cal" aria-hidden="true"><div class="leaf base"><i>${mo(d)}</i><b>${d.getDate()}</b></div>${L.reverse().join('')}<svg viewBox="0 0 44 44"><path pathLength="1" d="M31 13.500C24 8.500 11 13 11.500 25.500 12 37 31 38 33.500 26.500 35.500 17 26 11.500 16.500 15"/></svg></div>`}
const isCard=id=>id.startsWith('forever-yes:')||id.startsWith('forever-day:');
function cardBody(m){
 if(m.id.startsWith('forever-day:')){const day=(m.text.split('\n')[1]||'').trim(),d=new Date(day+'T12:00'),n=left(day);return calHTML(day)+`<p class="t" style="--d:2.5s">${d.toLocaleDateString('en-GB',{weekday:'long'})}, ${d.toLocaleDateString('en-GB',{day:'numeric',month:'long'})}</p><small class="t" style="--d:3s">Our day to talk${n>1?` · <b>${n} days</b>`:n===1?' · <b>tomorrow</b>':n===0?' · <b>today</b>':` · ${d.getFullYear()}`}</small>`;}
 const at=new Date(m.createdAt).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).replace(' at ',', ');return RING+`<p class="t" style="--d:3.1s">Let’s make it real</p><small class="t" style="--d:3.6s"><b>Safy</b> · ${at}</small>`;
}
function renderCard(m,row){
 row.classList.add('forever-memory');const plain=make('p','forever-text');plain.id='text-'+m.id;plain.textContent=m.text.replace('\n',' · ');row.append(plain);
 const host=make('div'),shadow=host.attachShadow({mode:'open'}),key='our-place:forever-card:'+m.id;let seen=false;try{seen=localStorage.getItem(key)==='1';}catch{}
 const link=make('link');link.rel='stylesheet';link.href='/forever-card.css';const button=make('button');button.type='button';shadow.append(link,button);
 const paint=still=>{button.className='k n'+(still?' s':'');put(button,cardBody(m));};
 button.onclick=()=>paint(false);row.append(host);
 if(seen||RM||typeof IntersectionObserver==='undefined'){paint(true);return;}
 // The first time it comes into view, it draws itself.
 button.className='k n wait';const io=new IntersectionObserver(es=>{if(document.hidden||!es.some(e=>e.isIntersecting))return;io.disconnect();try{localStorage.setItem(key,'1');}catch{}paint(false);},{threshold:.6});io.observe(host);
}
window.OurForever={init(c){ctx=c;},sync,tab,reset,available:()=>!!server,isCard,showCard:id=>!isCard(id)||!!server?.cards?.includes(id),renderCard,cardKey:id=>id.startsWith('forever-day:')?today():''};
})();
