(()=>{'use strict';
let followupsOpen=false,reconnectTimer=null,lastEvent=Date.now();
let connectionWanted=true,recoveryTask=null,recoveryAfter=0,recoveryFailures=0,outboxOwner=null,outboxDraining=false;
const delivering=new Set();
const openingStarted=performance.now(),activityNodes=new Map();
const $=s=>document.querySelector(s),categories=['Idea','Plan','Decision','Agreement','Discussion','Photo','Result'];
const installButton=$('#install-app');
let state=null,tab='chat',source=null,filter='All',attachment=null,reply=null,editing=null,older=[],sending=false,online=[],pending=new Map(),refreshing=null,historyBusy=false,historyEnd=false,historyHold=null,sessionEpoch=0;
const replySources=new Map();
function el(tag,text,parent,cls){const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;if(cls)n.className=cls;if(parent)parent.append(n);return n;}
function btn(text,parent,fn,cls){const b=el('button',text,parent,cls);b.type='button';b.onclick=()=>Promise.resolve(fn()).catch(error);return b;}
function info(){} // Visible results already confirm successful actions.
function error(e){window.OurChatTools?.notice(e?.message||String(e||'Please try again.'));}
async function api(path,data,signal){const epoch=sessionEpoch;const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined,signal:signal||AbortSignal.timeout(['voices','documents','photos'].includes(path)?120000:15000)});let v;try{v=await r.json();}catch{throw new Error('Connection lost. Your unsent text is still here.');}if(!r.ok){if(r.status===401&&path!=='login'&&epoch===sessionEpoch)signOutUI();const e=new Error(v.error||'Please try again.');e.status=r.status;throw e;}return v;}
// Uploads on a weak connection (or during a call) can drop halfway. Try once more by itself before showing "Upload failed";
// a real refusal from the server (too big, storage full…) is shown straight away.
async function upload(path,data){try{return await api(path,data);}catch(e){if(e.status)throw e;await new Promise(r=>setTimeout(r,1500));return api(path,data);}}
async function command(type,data={},id=crypto.randomUUID()){return api('command',{id,type,data});}
function signOutUI(){clearSourceHighlight();releaseAttachment(attachment);window.OurVideos?.cancelDraft(attachment);window.OurVideos?.reset();suspendConnectionProbe();presenceServerAt=0;presenceReceivedAt=0;window.OurTouch?.reset();window.OurMemories?.reset();window.OurVoice?.reset();window.OurPlaylist?.reset();window.OurMusic?.reset();replySources.clear();$('#send').disabled=false;resetUnread();window.OurChatTools?.reset();connectionWanted=false;outboxOwner=null;window.OurFiles?.reset();window.OurForever?.reset();window.OurBuzz?.reset();saveReading();readingOwner=null;readingRestoring=false;readingHold?.stop();historyHold?.stop();sendTyping(false);typingUntil=0;clearTimeout(typingHideTimer);clearTimeout(typingIdleTimer);clearTimeout(reconnectTimer);reconnectTimer=null;$('#echo-profile')?.close();window.OurAccount?.reset();window.readTracker?.reset();window.OurNotifications?.reset();window.OurCourt?.reset();window.OurPersonal?.reset();window.OurCare?.reset();window.OurCrown?.reset();window.OurJourney?.reset();window.OurOcho?.reset();window.OurDomino?.reset();window.OurBilliards?.reset();window.OurWord?.reset();window.OurMedia?.reset();$('#chat-wallpaper').removeAttribute('src');$('#chat-wallpaper').hidden=true;$('#background-dialog').close();sessionEpoch++;refreshing=null;window.OurComfort?.reset();historyBusy=false;activityNodes.clear();followupsOpen=false;source?.close();source=null;state=null;older=[];historyEnd=false;pending.clear();attachment=null;reply=null;editing=null;wall.reset();for(const key of Object.keys(tabPositions))delete tabPositions[key];$('#compose').value='';$('#item-form').reset();$('#feed').replaceChildren();$('#items').replaceChildren();$('#app').hidden=true;$('#login').hidden=false;$('#our-place-trial').classList.remove('signed-in');$('#account').replaceChildren(installButton);$('#password').value='';$('#older').disabled=false;$('#load-earlier').disabled=false;$('#history-status').textContent='';}
let readingOwner=null,readingRestoring=false,readingHold=null,readingAttempt=0;
function readingKey(){return 'our-place:reading:v2:'+state?.who;}
function saveReading(){if(!state||tab!=='chat'||readingRestoring||!$('#timeline').getClientRects().length)return;try{const mark=PlaceScroll.capture($('#timeline'));if(!mark.id)return;localStorage.setItem(readingKey(),JSON.stringify(mark));}catch{}}
async function restoreReading(){
 if(!state||tab!=='chat'||readingOwner===state.who)return;
 readingOwner=state.who;const owner=state.who,epoch=sessionEpoch;let mark;
 try{mark=JSON.parse(localStorage.getItem(readingKey()));}catch{}
 if(!mark||typeof mark.id!=='string'||!Number.isFinite(mark.offset)||!Number.isFinite(mark.top))return;
 readingRestoring=true;const attempt=++readingAttempt;
 const active=()=>tab==='chat'&&readingRestoring&&attempt===readingAttempt&&epoch===sessionEpoch&&state?.who===owner;
 try{
  const present=()=>[...$('#timeline').querySelectorAll('.message,[data-activity]')].some(n=>(n.dataset.message||'activity:'+n.dataset.activity)===mark.id);
  // Fetch authenticated history until the saved message is available; store no message text locally.
  while(!mark.end&&!present()&&!mark.id.startsWith('activity:')&&active()){
   const first=[...older,...state.messages].sort((a,b)=>a.sequence-b.sequence)[0];if(!first)break;
   const batch=await api('history?before='+encodeURIComponent(first.sequence));
   if(!active())return;
   if(!batch.length||!batch.some(m=>m.sequence<first.sequence))break;
   older=[...new Map([...batch,...older].map(m=>[m.id,m])).values()];paintFeed();
  }
  if(!active())return;
  readingHold?.stop();readingHold=PlaceScroll.hold($('#timeline'),mark,true);readingHold.restore();
  setTimeout(()=>{if(attempt===readingAttempt&&epoch===sessionEpoch)readingRestoring=false;},10000);
 }catch{if(attempt===readingAttempt)readingRestoring=false;}
}
for(const type of ['touchstart','pointerdown','wheel','keydown'])window.addEventListener(type,e=>{if(e?.target&&!$('#timeline').contains(e.target))return;if(readingRestoring){readingHold?.stop();readingRestoring=false;}},{capture:true,passive:true});
window.addEventListener('pagehide',saveReading);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveReading();});
const tabPositions={};
function goto(next,fromHistory=false){try{sessionStorage.setItem('our-place:tab',next==='editor'?'space':next);}catch{}window.OurTouch?.tab(next);if(next!=='chat')window.OurVoice?.stop();if(next!=='chat')window.OurChatTools?.close();window.OurBuzz?.close();if(!['chat','together','space','care','editor'].includes(next)&&!(next==='forever'&&window.OurForever?.available()))next='chat';const previous=tab,scroller=$('.shell');if(previous==='editor'&&next!=='editor')wall.saveDraft();if(previous!==next){if(previous==='chat'){saveReading();readingHold?.stop();readingRestoring=false;readingAttempt++;readingOwner=null;}tabPositions[previous]=scroller.scrollTop;if(!fromHistory)history.pushState({placeTab:next},'');}if(next!=='chat'){sendTyping(false);historyHold?.stop();}tab=next;for(const t of ['chat','together','space','care','editor'])$('#'+t).hidden=t!==next;const forever=$('#forever');if(forever)forever.hidden=next!=='forever';document.querySelectorAll('[data-tab]').forEach(b=>(b.classList.toggle('selected',b.dataset.tab===(next==='editor'?'space':next)),b.setAttribute('aria-current',b.dataset.tab===(next==='editor'?'space':next)?'page':'false')));window.OurCare?.tab(next);window.OurForever?.tab(next);window.OurOcho?.tab(next);window.OurMedia?.tab(next);window.OurMusic?.tab(next);if(next==='space')paintItems();if(next==='chat'){paint();if(previous!==next)restoreReading().catch(error);}if(next==='together')$('#continue-round').hidden=!activities().some(a=>a.status==='active');if(previous!==next)scroller.scrollTop=next==='editor'?0:tabPositions[next]??0;}
if('scrollRestoration' in history)history.scrollRestoration='manual';
history.replaceState({placeTab:'chat'},'');window.addEventListener('popstate',e=>{window.OurCare?.fromHistory?.(e.state);goto(e.state?.placeTab||'chat',true);});
let deliveryBusy=false,wireKnown=null,wireFullAt=0;
function acknowledgeDelivery(){if(deliveryBusy||!state)return;const ids=state.messages.filter(m=>m.author!==state.who&&!['Echo','Together'].includes(m.author)&&m.status==='sent'&&!m.deliveredAt).map(m=>m.id);if(!ids.length)return;deliveryBusy=true;api('delivered',{ids}).catch(()=>{}).finally(()=>deliveryBusy=false);}
function absorb(next){snapshotSerial++;wireKnown=null;if(state?.who===next.who)older=[...new Map([...older,...state.messages].map(m=>[m.id,m])).values()].sort((a,b)=>a.sequence-b.sequence);reconcileReads(next);state=next;paintUnread();connectionWanted=true;restoreOutbox();window.OurVideos?.sync(state);window.OurFiles?.sync(state);window.OurBuzz?.sync(state);window.OurPersonal?.sync(state);window.OurCare?.sync(state);window.OurForever?.sync(state);window.OurCourt?.sync(state);window.OurOcho?.sync(state);window.OurDomino?.sync(state);window.OurBilliards?.sync(state);window.OurWord?.sync(state);window.OurMedia?.sync(state);window.OurPlaylist?.sync(state);for(const m of state.messages){const queued=pending.get(m.id);if(queued)queued.confirmed=true;pending.delete(m.id);if(m.author===state.who)removeOutbox(m.author,m.id);}$('#login').hidden=true;$('#app').hidden=false;$('#our-place-trial').classList.add('signed-in');$('#account').replaceChildren();el('span',state.who, $('#account'));$('#account').append(installButton);const logout=btn('',$('#account'),async()=>{await api('logout',{});signOutUI();},'sign-out-icon');logout.setAttribute('aria-label','Sign out');logout.title='Sign out';logout.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 4H4v16h6M9 12h12m-4-4 4 4-4 4"/></svg>';paint();window.OurCrown?.sync(state);window.OurPersonal?.decorate();window.OurNotifications?.sync(state);window.OurComfort?.sync(state);window.OurTouch?.sync(state);acknowledgeDelivery();restoreReading().catch(()=>{});finishOpening();}
let snapshotSerial=0;
async function sync(){if(refreshing)return refreshing;const epoch=sessionEpoch,serial=snapshotSerial;const base=state,known=state&&wireKnown&&Date.now()-wireFullAt<600000?wireKnown:null;const task=api(known?'state?known='+encodeURIComponent(known):'state').then(next=>{const receipt=typeof next?.wireReceipt==='string'?next.wireReceipt:null,partial=next?.wirePartial===true;if(next){delete next.wireReceipt;delete next.wirePartial;}if(epoch===sessionEpoch){if(serial===snapshotSerial){if(partial&&!(state===base&&base?.who===next.who)){wireKnown=null;setTimeout(()=>void sync().catch(()=>{}),0);return;}absorb(partial?{...base,...next}:next);wireKnown=receipt;if(!partial)wireFullAt=Date.now();}if(!document.hidden){window.OurNotifications?.connection?.(true);window.OurNotifications?.refreshPresence?.();}}}).finally(()=>{if(refreshing===task)refreshing=null;});refreshing=task;return task;}
let typingUntil=0,typingHideTimer,typingIdleTimer,typingLastSent=0,typingActive=false,typingQueue=Promise.resolve();
function paintTyping(){const n=$('#typing-hand');if(!n)return;const active=!!state&&Date.now()<typingUntil;n.classList.toggle('is-typing',active);n.setAttribute('aria-label',active?(state.who==='Mahmoud'?'Safy':'Mahmoud')+' is typing':'');}
function receiveTyping(d){if(!state||d.who===state.who)return;clearTimeout(typingHideTimer);typingUntil=d.active?Date.now()+4500:0;paintTyping();if(d.active)typingHideTimer=setTimeout(()=>{typingUntil=0;paintTyping();},4500);}
function sendTyping(active){if(!state)return;clearTimeout(typingIdleTimer);if(active){typingIdleTimer=setTimeout(()=>sendTyping(false),2000);if(typingActive&&Date.now()-typingLastSent<1200)return;}else if(!typingActive)return;typingActive=active;typingLastSent=Date.now();const epoch=sessionEpoch;typingQueue=typingQueue.catch(()=>{}).then(()=>{if(state&&epoch===sessionEpoch)return api('typing',{active});}).catch(()=>{});}
$('#compose').addEventListener('input',()=>sendTyping(tab==='chat'&&!document.hidden&&!!$('#compose').value.trim()));
$('#compose').addEventListener('blur',()=>sendTyping(false));
document.addEventListener('visibilitychange',()=>{if(document.hidden)sendTyping(false);});
window.addEventListener('pagehide',()=>sendTyping(false));
let presenceReceivedAt=0,presenceServerAt=0;
function receivePresence(value){if(!state||value.who&&value.who!==state.who||!Array.isArray(value.online))return;if(value.serverNow&&value.serverNow<presenceServerAt)return;presenceServerAt=value.serverNow||0;presenceReceivedAt=Date.now();online=value.online;paintPresence();if(online.includes(state.who))connectionReport('ready');}
// Timing only: no messages, tokens, account details or request URLs are recorded.
let connectionAttempt={at:performance.now(),reason:'open',waiting:false,done:false};
function beginConnectionAttempt(reason){connectionAttempt={at:performance.now(),reason,waiting:false,done:false};}
function connectionReport(stage){
 const attempt=connectionAttempt;if(attempt.done||document.hidden||!state)return;
 const elapsedMs=Math.round(performance.now()-attempt.at);
 if(stage==='ready'){attempt.done=true;}
 else {if(elapsedMs<5000||attempt.waiting)return;attempt.waiting=true;}
 const data={stage,reason:attempt.reason,elapsedMs,streamState:source?.readyState??2,eventAgeMs:Math.max(0,Date.now()-lastEvent),focused:document.hasFocus()};
 if(window.OurConnectionTrace){window.OurConnectionTrace.report(data);return;}
 void fetch('/api/connection-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(3000)}).catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)beginConnectionAttempt('resume');});
window.addEventListener('online',()=>beginConnectionAttempt('network'));
setInterval(()=>connectionReport('waiting'),1000);
window.addEventListener('our-place-presence',e=>receivePresence(e.detail));
setInterval(()=>{if(state&&Date.now()-presenceReceivedAt>5000)paintPresence(false);},1000);
function paintPresence(known=true){const root=$('#presence');root.replaceChildren();for(const name of ['Mahmoud','Safy']){const group=el('span',null,root,'presence-group');const on=known&&online.includes(name),label=known?(on?'Online':'Offline'):'Reconnecting';const person=el('span',name+' ',group,'person');person.setAttribute('aria-label',name+' · '+label);person.title=name+' · '+label;el('span',null,person,'presence-dot '+(known?(on?'online':'offline'):'unknown')).setAttribute('aria-hidden','true');const hand=el('span','✍️',group,'typing-hand');if(name!==state?.who){hand.id='typing-hand';hand.setAttribute('role','status');}else hand.setAttribute('aria-hidden','true');}paintTyping();window.OurCrown?.decorate();}

function connect(){if(!connectionWanted||document.hidden||navigator.onLine===false||Date.now()<(connect.retryAt||0))return;if(source&&source.readyState!==2&&(source===resumeSource&&Date.now()<resumeUntil||Date.now()-lastEvent<(source.readyState===0?12000:20000)))return;clearTimeout(reconnectTimer);reconnectTimer=null;source?.close();const streamPath='/api/events?patch=1'+(state&&wireKnown&&Date.now()-wireFullAt<600000?'&known='+encodeURIComponent(wireKnown):'');source=new EventSource(window.OurConnectionTrace?.streamURL(streamPath)||streamPath);lastEvent=Date.now();const stream=source,epoch=sessionEpoch;const listen=(type,fn)=>stream.addEventListener(type,e=>{if(source!==stream||epoch!==sessionEpoch)return;lastEvent=Date.now();if(type!=='open'&&type!=='session-ended'){connect.failures=0;connect.retryAt=0;window.OurNotifications?.connection?.(true);}fn(e);});listen('shared-touch',e=>window.OurTouch?.receive(JSON.parse(e.data).moment));listen('buzz',e=>window.OurBuzz?.receive(JSON.parse(e.data)));listen('heart-rain',e=>window.OurHeartRain?.receive(JSON.parse(e.data)));listen('typing',e=>receiveTyping(JSON.parse(e.data)));listen('files-changed',()=>window.OurFiles?.changed());listen('video-removed',e=>window.OurVideos?.removed(JSON.parse(e.data).id));
 listen('heartbeat',()=>lastEvent=Date.now());listen('open',()=>{window.OurConnectionTrace?.stream(stream.url,'open');window.OurNotifications?.refreshPresence?.();window.OurTouch?.connection(true);clearTimeout(reconnectTimer);reconnectTimer=null;recoveryFailures=0;recoveryAfter=0;if(Date.now()-presenceReceivedAt>5000)paintPresence(false);drainOutbox();});listen('session-ended',signOutUI);listen('snapshot',e=>{lastEvent=Date.now();absorb(JSON.parse(e.data));wireFullAt=Date.now();});listen('wire',e=>{if(state)wireKnown=e.data;});listen('snapshot-patch',e=>{lastEvent=Date.now();if(state)absorb({...state,...JSON.parse(e.data)});else void sync();});listen('delivered',e=>{if(!state)return;const r=JSON.parse(e.data);for(const m of [...older,...state.messages])if(r.ids.includes(m.id))m.deliveredAt=r.at;paintFeed();});listen('read',e=>{if(!state)return;const r=JSON.parse(e.data);applyReadReceipt(r);paintFeed();});listen('presence',e=>{receivePresence(JSON.parse(e.data));});listen('delta',e=>{const d=JSON.parse(e.data),m=state?.messages.find(m=>m.id===d.id);if(m){const f=$('#timeline'),mark=tab==='chat'?PlaceScroll.capture(f):null;m.text+=d.text;const p=document.getElementById('text-'+d.id);if(p&&mark){renderMessageText(p,m);window.OurChatTools?.highlight();}if(mark)PlaceScroll.restore(f,mark);}});listen('wall-delta',e=>wall.delta(JSON.parse(e.data)));listen('notice',e=>{const text=JSON.parse(e.data).text;if(text!=='Echo stopped.')error(text);});source.onerror=()=>{
  if(source!==stream||epoch!==sessionEpoch)return;
  window.OurConnectionTrace?.stream(stream.url,'error');
  // Own retries instead of leaving EventSource's 250 ms retry loop running,
  // especially while Android has suspended the page in the background.
  stream.close();source=null;clearTimeout(reconnectTimer);reconnectTimer=null;
  window.OurTouch?.connection(false);
  if(Date.now()-lastProbeAt>5000)window.OurNotifications?.connection?.(false);
  typingUntil=0;paintTyping();
  const delay=Math.min(8000,500*2**Math.min(connect.failures||0,4));
  connect.failures=(connect.failures||0)+1;connect.retryAt=Date.now()+delay;
  if(document.hidden||navigator.onLine===false||!connectionWanted)return;
  reconnectTimer=setTimeout(()=>{
   reconnectTimer=null;
   if(epoch!==sessionEpoch||!connectionWanted||document.hidden||navigator.onLine===false)return;
   if(Date.now()-presenceReceivedAt>5000)paintPresence(false);
   window.OurMedia?.connection(false);connect();
  },delay);
 };}

$('#login-form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;$('#login-error').textContent='';try{await api('login',{email:$('#email').value,password:$('#password').value});$('#password').value='';connectionWanted=true;recoveryAfter=0;await sync();connect();}catch(e){$('#login-error').textContent=e.message;}finally{b.disabled=false;}};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>goto(b.dataset.tab));
// Main-section swipe navigation. Nested activities own their gestures.
(()=>{
 const root=$('#app'),tabs=['chat','together','space','care'];let gesture=null,suppressUntil=0;
 const blocked='input,textarea,select,button,a,summary,label,[contenteditable],dialog,[role="dialog"],canvas,video,audio,iframe,#ocho-panel,#domino-panel,#word-panel,#billiards-panel,#court-panel,#media-panel,[data-no-tab-swipe]';
 function available(){return !!state&&tabs.includes(tab)&&!document.querySelector('dialog[open],[aria-modal="true"]')&&!window.getSelection()?.toString();}
 root.addEventListener('touchstart',e=>{
  gesture=null;if(e.touches.length!==1||!available()||e.target.closest(blocked))return;
  const t=e.touches[0];if(t.clientX<24||t.clientX>window.innerWidth-24)return;
  for(let n=e.target;n&&n!==root;n=n.parentElement){if(n.scrollWidth>n.clientWidth+2&&/auto|scroll/.test(getComputedStyle(n).overflowX))return;}
  gesture={id:t.identifier,x:t.clientX,y:t.clientY,started:performance.now(),tab,locked:false};
 },{passive:true});
 root.addEventListener('touchmove',e=>{
  const g=gesture;if(!g)return;if(window.OurTouch?.ownsGesture()||e.touches.length!==1||!available()||tab!==g.tab){gesture=null;return;}
  const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.locked){if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)*0.65){gesture=null;return;}if(Math.abs(dx)>18&&Math.abs(dx)>Math.abs(dy)*1.6)g.locked=true;}
  if(g.locked&&e.cancelable)e.preventDefault();
 },{passive:false});
 root.addEventListener('touchend',e=>{
  const g=gesture;gesture=null;if(!g||window.OurTouch?.ownsGesture()||!available()||tab!==g.tab||performance.now()-g.started>800)return;
  const t=[...e.changedTouches].find(t=>t.identifier===g.id);if(!t)return;
  const dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(Math.abs(dx)<64||Math.abs(dx)<Math.abs(dy)*1.6)return;
  suppressUntil=performance.now()+400;const order=window.OurForever?.available()?[...tabs,'forever']:tabs,next=order[order.indexOf(tab)+(dx<0?1:-1)];if(!next)return;
  goto(next);
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)$('#'+next).animate?.([{opacity:0.65},{opacity:1}],{duration:160,easing:'ease-out'});
 },{passive:true});
 root.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
 root.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopPropagation();}},true);
})();

function paint(){if(!state)return;paintWallpaper();const paused=state.pauses.length>0,mine=state.pauses.includes(state.who);$('#pause').textContent=mine?'Allow Echo':'Pause Echo';$('#silence').textContent=mine?'Allow Echo for me':'Pause Echo for me';$('#ask-label').textContent='Echo';$('#echo-power').textContent=state.echoInvited&&!paused?'On':'Off';$('#echo-switch').classList.toggle('is-on',!!state.echoInvited&&!paused);$('#ask').checked=!!state.echoInvited&&!paused;$('#ask').disabled=paused;$('#invite-hint').textContent=paused?'Paused — resume permissions in More':state.echoInvited?'On for both · each message can use AI credit':'Off · stays on when invited';$('#echo-status').textContent=state.jobs.some(j=>j.scope==='shared')?(paused?'Echo is replying once · Just Us stays on':'Echo is replying…'):paused?'Just Us · paused by '+state.pauses.join(' & '):state.aiConnected?(state.echoInvited?'Echo is with you · turn off to silence':'Echo is silent · invite when you want'):'Echo is not connected';paintEchoProfile();$('#recall').textContent=paused?'Ask Echo once to recap':'Ask Echo to recap';$('#stop').hidden=!state.jobs.length;$('#compose').placeholder='Message '+(state.who==='Mahmoud'?'Safy':'Mahmoud')+'…';const mark=tab==='chat'?PlaceScroll.capture($('#timeline')):null;paintFeed();paintProposals();paintPins();if(mark){PlaceScroll.restore($('#timeline'),mark);updateLatest();updateActivityReminder();}if(tab==='space')paintItems();}
function closeFollowups(){followupsOpen=false;$('#activity-list').hidden=true;paintPins();updateActivityReminder();}
$('#followups').onclick=()=>{followupsOpen=!followupsOpen;$('#pinned').open=false;$('#activity-list').hidden=true;paintPins();updateActivityReminder();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state&&followupsOpen)closeFollowups();});
document.addEventListener('pointerdown',e=>{if(state&&followupsOpen&&!e.target.closest('#followups,#pinned,#activity-reminder'))closeFollowups();});
function renderMessageText(parent,message){
 const value=message.text||(message.status==='streaming'?'Echo is thinking…':'');
 function links(root,text){
  const pattern=/\[([^\]\n]+)\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\)|(https?:\/\/[^\s<>"\u0000-\u001f]+)/gi;let cursor=0,match;
  while((match=pattern.exec(text))){
   let address=match[2]||match[3],label=match[1],tail='';
   if(!label){while(/[.,!?;:،؛؟\]}]$/.test(address)||(address.endsWith(')')&&(address.match(/\)/g)||[]).length>(address.match(/\(/g)||[]).length)){tail=address.slice(-1)+tail;address=address.slice(0,-1);}label=address;}
   let valid=false;try{const url=new URL(address);valid=['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;}catch{}
   root.append(document.createTextNode(text.slice(cursor,match.index)));
   if(valid){const a=document.createElement('a');a.textContent=label;a.href=address;a.target='_blank';a.rel='noopener noreferrer';a.className='message-link';root.append(a);if(tail)root.append(document.createTextNode(tail));}
   else root.append(document.createTextNode(match[0]));
   cursor=pattern.lastIndex;
  }
  if(cursor===0)root.textContent=text;else if(cursor<text.length)root.append(document.createTextNode(text.slice(cursor)));
 }
 parent.replaceChildren();if(message.author!=='Echo'){if(/^(😬 Gzzzz|👑 Still my crown\.) · to (Mahmoud|Safy)$/.test(value)&&window.OurBuzz?.setIcon){const icon=document.createElement('span');window.OurBuzz.setIcon(icon,value.startsWith('👑')?'crown':'gzzzz');parent.append(icon,document.createTextNode(value.slice(3)));}else links(parent,value);return;}const parts=value.split('**');parts.forEach((part,i)=>{if(i%2){const strong=document.createElement('strong');links(strong,part);parent.append(strong);}else{const span=document.createElement('span');links(span,part);parent.append(span);}});
}
function paintWallpaper(){const image=state.wallpaper?.image,img=$('#chat-wallpaper');img.hidden=!image;if(image){const url='/api/photos/'+image;if(img.getAttribute('src')!==url)img.src=url;}else img.removeAttribute('src');}
let backgroundChoice=null,backgroundData=null,backgroundURL=null,backgroundRevision=0,backgroundBusy=false;
function clearBackgroundPreview(){if(backgroundURL)URL.revokeObjectURL(backgroundURL);backgroundURL=null;backgroundData=null;}
$('#chat-background').onclick=()=>{clearBackgroundPreview();backgroundChoice=state.wallpaper?.image??null;backgroundRevision=state.wallpaper?.revision??0;const preview=$('#background-preview');preview.hidden=!backgroundChoice;if(backgroundChoice)preview.src='/api/photos/'+backgroundChoice;else preview.removeAttribute('src');$('#background-status').textContent='';$('#background-dialog').showModal();};
$('#background-choose').onclick=()=>{if(!backgroundBusy)$('#background-file').click();};
$('#background-file').onchange=async()=>{const file=$('#background-file').files[0];if(!file)return;const epoch=sessionEpoch;backgroundBusy=true;$('#background-save').disabled=true;try{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Choose a JPG, PNG or WebP up to 5 MB.');const bitmap=await createImageBitmap(file),canvas=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();if(epoch!==sessionEpoch)return;const data=canvas.toDataURL('image/jpeg',.75).split(',')[1];if(data.length>1300000)throw Error('Choose a smaller photo.');clearBackgroundPreview();backgroundData=data;backgroundURL=URL.createObjectURL(file);$('#background-preview').src=backgroundURL;$('#background-preview').hidden=false;$('#background-status').textContent='Ready to save. A dark overlay keeps messages readable.';}catch(e){$('#background-status').textContent=e.message;}finally{backgroundBusy=false;$('#background-save').disabled=false;$('#background-file').value='';}};
$('#background-reset').onclick=()=>{if(backgroundBusy)return;clearBackgroundPreview();backgroundChoice=null;$('#background-preview').hidden=true;$('#background-preview').removeAttribute('src');$('#background-status').textContent='Original background selected. Save to apply.';};
$('#background-save').onclick=async()=>{if(backgroundBusy)return;const epoch=sessionEpoch;backgroundBusy=true;$('#background-save').disabled=true;try{if(backgroundData){const photo=await api('photos',{data:backgroundData});if(epoch!==sessionEpoch)return;backgroundChoice=photo.id;backgroundData=null;}if(epoch!==sessionEpoch)return;await command('wallpaper.set',{image:backgroundChoice,revision:backgroundRevision});await sync();$('#background-dialog').close();clearBackgroundPreview();info('Chat background updated for both of you.');}catch(e){$('#background-status').textContent=e.message;}finally{backgroundBusy=false;$('#background-save').disabled=false;}};
$('#background-cancel').onclick=()=>{if(!backgroundBusy)$('#background-dialog').close();};$('#background-dialog').addEventListener('cancel',e=>{if(backgroundBusy)e.preventDefault();});
$('#background-dialog').addEventListener('close',()=>{if(!backgroundBusy)clearBackgroundPreview();});

function messageDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?null:d;}
function dayKey(value){const d=messageDate(value);return d?[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-'):'unknown';}
function dayLabel(value){const d=messageDate(value);if(!d)return 'Date unavailable';const now=new Date(),yesterday=new Date(now);yesterday.setDate(now.getDate()-1);return dayKey(d)===dayKey(now)?'Today':dayKey(d)===dayKey(yesterday)?'Yesterday':new Intl.DateTimeFormat('en',{day:'numeric',month:'short',year:'numeric'}).format(d);}
function messagePhotos(m){try{return m.images?(Array.isArray(m.images)?m.images:JSON.parse(m.images)):(m.image?[m.image]:[]);}catch{return m.image?[m.image]:[];}}
function fileSize(n){return n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';}
function paintFeed(){if(tab!=='chat')return;const f=$('#feed'),scroll=$('#timeline'),mark=PlaceScroll.capture(scroll);for(const n of activityNodes.values())n.remove();const days=new Map([...f.querySelectorAll('.day-divider')].map(n=>[n.dataset.day,n])),ordered=[];const existing=new Map([...f.children].filter(n=>n.dataset.message).map(n=>[n.dataset.message,n]));const previousLast=f.lastElementChild?.dataset.message;const merged=[...new Map([...older,...state.messages,...pending.values()].map(m=>[m.id,m])).values()].filter(m=>!window.OurForever||window.OurForever.showCard(m.id)).sort((a,b)=>(a.sequence??Number.MAX_SAFE_INTEGER)-(b.sequence??Number.MAX_SAFE_INTEGER));if(!merged.length){f.replaceChildren();el('p','Your next good conversation starts here.',f,'empty');paintActivity();return;}
 const lastOwn=[...merged].reverse().find(m=>m.author===state.who)?.id,lastRead=[...merged].reverse().find(m=>m.author===state.who&&m.readAt)?.id;let previous=null;
 let lastDay=null;for(const m of merged){const key=dayKey(m.createdAt);if(key!==lastDay){const divider=days.get(key)||el('div',dayLabel(m.createdAt),null,'day-divider');divider.dataset.day=key;const label=dayLabel(m.createdAt);if(divider.textContent!==label)divider.textContent=label;ordered.push(divider);days.delete(key);lastDay=key;}const grouped=previous?.author===m.author&&dayKey(previous.createdAt)===key&&Math.abs(new Date(m.createdAt)-new Date(previous.createdAt))<300000;previous=m;const signature=JSON.stringify([grouped,lastRead===m.id,lastOwn===m.id,state.personal?.profiles,m.deliveredAt,m.text,m.status,m.image,m.images,m.document,m.audio,m.audioMime,m.video,m.reply,m.createdAt,m.readAt,state.messageReactions?.[m.id],(state.pins||[]).some(p=>p.id===m.id),window.OurForever?.isCard(m.id)?window.OurForever.cardKey(m.id):'']);const old=existing.get(m.id);if(old&&old.dataset.signature===signature){ordered.push(old);existing.delete(m.id);continue;}const retainedPhoto=old?.querySelector('img[data-chat-photo]'),retainedAudio=old?.querySelector('audio'),retainedVideo=old?.querySelector('[data-chat-video]');old?.remove();existing.delete(m.id);const row=el('div',null,null,'message '+m.author.toLowerCase()+(m.author===state.who?' mine':''));ordered.push(row);row.classList.toggle('grouped',!!grouped);row.dataset.message=m.id;row.dataset.author=m.author;row.dataset.sent=String(m.status==='sent');row.dataset.sequence=m.sequence??Number.MAX_SAFE_INTEGER;row.dataset.signature=signature;if(m.author==='Together'){if(window.OurForever?.isCard(m.id)){window.OurForever.renderCard(m,row);continue;}row.classList.add('shared-touch-memory');if(m.id.startsWith('word-win:')){row.classList.add('word-win-memory');const lines=m.text.split('\n');row.innerHTML='<svg class="touch-memory-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a4 4 0 0 0 4 4M17 6h3v1a4 4 0 0 1-4 4M12 14v4M8.5 21h7M9.5 18h5"/></svg>';el('p',lines[0],row).id='text-'+m.id;const tiles=el('div',null,row,'word-win-tiles');for(const ch of [...(lines[1]||'')])el('span',ch,tiles);el('small',lines[2]||'',row,'word-win-stats');el('small',new Intl.DateTimeFormat('en',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(m.createdAt)).replace(/, (\d{1,2}:)/,' · $1'),row,'word-win-date');continue;}if(m.id.startsWith('shared-listen:')){row.innerHTML='<svg class="touch-memory-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h4v-7H4m16 0h1v7h-4v-7h3M12 20l-3-3c-2-3 2-4 3-2 1-2 5-1 3 2z"/></svg>';const lines=m.text.split('\n');el('p',lines[0],row).id='text-'+m.id;el('small','Mahmoud & Safy · '+lines[1],row);const details=el('details',null,row);el('summary','Our songs',details);for(const title of lines.slice(2)){const track=state.playlist?.tracks?.find(t=>t.title===title);if(track)btn(title,details,()=>window.OurMusic.play(track.audio,track.title));else el('p',title,details);}continue;}row.classList.toggle('shared-hug-memory',m.id.startsWith('shared-hug:'));row.innerHTML=m.id.startsWith('shared-hug:')?'<svg class="touch-memory-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g transform="translate(24 0) scale(-1 1)"><path d="M3.5 8V5.5C3.5 2.2 6 1 8.5 2c1.2-.4 2.5.3 2.5 1.5 0 1-1 1.5-2 1.5L6 4.5 4.5 6M4 6.5V8a3 3 0 0 0 6 0V6M3.8 10C1.8 11 1.5 13 2 16l1 5M10.8 9.5c.3-3 4-3.8 6.3-2.1 2.2 1.7 1.1 5.1 3 7.3.9 1 1.3 2.2.4 3.3M12 9.2c1.7.2 2.6 1.3 4.1 1.6M11 10v1.5c0 2.8 3.5 3.6 4.7 1l.4-1.7M16.5 14.5l-4.2 4.2-6.8-3.3c-2.1-1-3.4 1.7-1.3 2.8L12 22c1.1.5 2.3.2 3.2-.5l4.3-3.5M6.8 11l3.8 5.5M17.5 18.8c1.3 1 1 2.4-.5 2.8L13 23M4 18v3.5"/></g></svg>':'<svg class="touch-memory-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M5 17v-5a7 7 0 0 1 14 0v6M8 20v-8a4 4 0 0 1 8 0v9M11 22V12a1 1 0 0 1 2 0v10M2 13v-1a10 10 0 0 1 20 0v3"/></svg>';if(m.id.startsWith('shared-hands:')){row.classList.add('shared-hands-memory');row.innerHTML='<img class="touch-memory-icon" src="/hold-hands-memory.webp" alt="Interlaced hands">';}el('p',m.text,row).id='text-'+m.id;el('small','Mahmoud & Safy · '+new Intl.DateTimeFormat('en',{...(m.id.startsWith('shared-hands:')?{day:'numeric',month:'short',year:'numeric'}:{}),hour:'2-digit',minute:'2-digit'}).format(new Date(m.createdAt)),row);continue;}if(m.author!=='Echo')el('div',m.author[0],row,'avatar');const column=el('div',null,row,'message-column');const meta=el('div',null,column,'message-meta');el('b',m.author,meta);const content=el('div',null,column,'message-content');const b=el('div',null,content,'bubble');if(m.author==='Echo'){const badge=btn('✦',b,openEchoProfile,'echo-inline-badge echo-profile-trigger');badge.setAttribute('aria-label','About Echo');badge.setAttribute('aria-haspopup','dialog');badge.title='About Echo';}const date=messageDate(m.createdAt);if(date&&!m.video){const time=el('time',new Intl.DateTimeFormat('en',{hour:'2-digit',minute:'2-digit'}).format(date),meta);time.dateTime=date.toISOString();time.title=new Intl.DateTimeFormat('en',{dateStyle:'full',timeStyle:'long'}).format(date);}if(m.reply){const original=merged.find(x=>x.id===m.reply);const quote=btn('',b,()=>openSource(m.reply),'quote reply-link');quote.setAttribute('aria-label','Go to original message');paintQuote(quote,original);if(!original){const epoch=sessionEpoch;if(!replySources.has(m.reply))replySources.set(m.reply,api('messages/'+encodeURIComponent(m.reply)).catch(()=>null));replySources.get(m.reply).then(source=>{if(epoch===sessionEpoch&&quote.isConnected)paintQuote(quote,source);});}}const p=el('p',m.text||(m.status==='streaming'?'Echo is thinking…':''),b,m.status==='streaming'?'streaming':'');p.id='text-'+m.id;p.dir='auto';renderMessageText(p,m);if(m.video){if(!m.text||/^[^\n]+\.(mp4|mov)$/i.test(m.text.trim()))p.hidden=true;window.OurVideos?.mount(b,m.video,retainedVideo,m.createdAt);b.append(p);}if(m.audio&&m.audioMime==='audio/mpeg'){window.OurMusic.mount(b,m.audio,p);window.OurPlaylist?.mount(b,m.audio,m.text);}else if(m.audio){const sound=retainedAudio||el('audio',null,b);b.append(sound);sound.controls=true;sound.preload='metadata';if(sound.getAttribute('src')!=='/api/voices/'+m.audio)sound.src='/api/voices/'+m.audio;sound.setAttribute('aria-label','Voice message from '+m.author);sound.className='voice-message';}const photos=messagePhotos(m);if(photos.length>1){const grid=photos.length>1?el('div',null,b,'chat-photo-grid'):b;if(photos.length>1)grid.dataset.count=photos.length;for(const [index,id] of photos.entries()){const im=el('img',null,grid);im.src='/api/photos/'+id;im.alt='Photo '+(index+1)+' of '+photos.length;im.loading='lazy';im.dataset.chatPhoto='true';im.tabIndex=0;im.setAttribute('role','button');im.setAttribute('aria-label','Open '+im.alt);}}else if(m.image){const url='/api/photos/'+m.image,im=retainedPhoto?.getAttribute('src')===url?retainedPhoto:el('img',null,b);b.append(im);if(im.getAttribute('src')!==url)im.src=url;im.alt=m.text||'Shared photo';im.loading='lazy';im.dataset.chatPhoto='true';im.tabIndex=0;im.setAttribute('role','button');im.setAttribute('aria-label','Open shared photo');}if(m.document){const card=el('div',null,b,'chat-document');el('span','PDF',card,'document-icon');const details=el('div',null,card,'document-details');const name=el('strong',m.documentName||'PDF document',details);const size=el('small',m.documentSize?fileSize(m.documentSize):'PDF',details);const links=el('div',null,details,'document-links');for(const [label,query] of [['Open',''],['Download','?download=1']]){const a=el('a',label,links);a.href='/api/documents/'+encodeURIComponent(m.document)+query;a.target='_blank';a.rel='noopener';}const epoch=sessionEpoch;api('documents/'+encodeURIComponent(m.document)+'?meta=1').then(d=>{if(epoch===sessionEpoch&&card.isConnected){name.textContent=d.name;size.textContent=fileSize(d.size);}}).catch(()=>{size.textContent='Could not load file details';});}const footer=el('div',null,column,'message-footer');const receipt=el('small',m.status==='sent'?'✓':m.status==='failed-local'?'Not sent · retry':m.status==='streaming'?'Replying…':'Sending…',m.status==='sent'?content:footer,'status');receipt.hidden=m.author===state.who?m.status!=='failed-local'&&m.id!==lastOwn&&!(m.readAt&&m.id===lastRead):m.status==='sent';receipt.title=m.status==='sent'?(m.deliveredAt?'Delivered':'Sent'):receipt.textContent;receipt.setAttribute('aria-label',receipt.title);if(m.deliveredAt)receipt.classList.add('delivered');if(m.author===state.who&&m.readAt&&m.id===lastRead){const partner=state.who==='Mahmoud'?'Safy':'Mahmoud';receipt.textContent='';receipt.classList.add('read-receipt');receipt.title='Seen by '+partner;receipt.setAttribute('aria-label',receipt.title);const photo=state.personal?.profiles?.[partner]?.photo;if(photo){const avatar=el('img',null,receipt);avatar.src='/api/photos/'+photo;avatar.alt=receipt.title;}else receipt.textContent=partner[0];}if(m.status==='sent')window.OurComfort?.chatReactions(row,b,m,state);const actions=el('details',null,footer,'message-actions');el('summary','⋯',actions).setAttribute('aria-label','Message actions');row.addEventListener('click',e=>{if(e.target.closest('.bubble')&&!e.target.closest('button,a,summary,details,img,audio,video,[data-profile-name]'))toggleMessageDetails(row);});if(m.status==='failed-local'){btn('Retry',actions,()=>deliver(m));}else if(m.status==='sent'){btn('React',actions,()=>row.dispatchEvent(new Event('react-request')));btn((state.pins||[]).some(p=>p.id===m.id)?'Unpin for both':'Pin for both',actions,()=>command('message.pin',{id:m.id,value:!(state.pins||[]).some(p=>p.id===m.id)}).then(sync));btn('Reply',actions,()=>{reply=m;paintReply();$('#compose').focus();});if(!m.video&&!m.document&&messagePhotos(m).length<=1){btn('Save to folder',actions,()=>window.OurFiles?.saveMessage(m));btn('Save to Our Space',actions,()=>editItem({type:m.image?'Photo':'Idea',title:m.text||'Shared photo',image:m.image,source:m.id}));}if(m.image)btn('Ask Echo about this photo',actions,()=>{attachment={id:m.image,ai:true};if(!state.echoInvited){command('echo.invite',{value:true}).then(sync).catch(error);}paintAttachment();$('#compose').focus();info('Write what you would like Echo to look at.');});}}
 for(const unused of [...existing.values(),...days.values()])unused.remove();for(const empty of f.querySelectorAll('.empty'))empty.remove();let cursor=f.firstChild;for(const node of ordered){if(node===cursor)cursor=cursor.nextSibling;else f.insertBefore(node,cursor);}paintActivity();PlaceScroll.restore(scroll,mark);updateLatest();window.OurCrown?.decorate();window.OurChatTools?.highlight();window.OurMusic?.refresh();
}
function paintQuote(root,message){
 root.replaceChildren();root.dir='auto';
 if(!message){el('span','Earlier message · tap to view',root);return;}
 const text=el('span',null,root,'reply-copy');el('strong',message.author,text);el('span',message.text?.slice(0,140)||(message.video?'Video':message.audio?'Voice message':message.image?'Photo':'Message'),text);
 if(message.image){const im=el('img',null,root,'reply-thumbnail');im.src='/api/photos/'+message.image;im.alt='Photo in original message';im.loading='lazy';}
}
function paintReply(){const r=$('#reply');r.replaceChildren();r.hidden=!reply;if(reply){const preview=el('div',null,r,'reply-preview');paintQuote(preview,reply);btn('Cancel reply',r,()=>{reply=null;paintReply();});}}
function releaseAttachment(d){if(d?.preview)URL.revokeObjectURL(d.preview);for(const item of d?.items||[])if(item.preview)URL.revokeObjectURL(item.preview);}
function paintAttachment(){const p=$('#attachment');p.replaceChildren();p.hidden=!attachment;$('#send').disabled=!!attachment&&(!attachment.id||attachment.failed||attachment.uploading);if(!attachment)return;
 if(attachment.kind==='photos'){const strip=el('div',null,p,'photo-draft-strip');for(const item of attachment.items){const tile=el('div',null,strip,'photo-draft-tile');const im=el('img',null,tile);im.src=item.preview;im.alt='Selected photo';}el('span',attachment.failed?'Upload failed · choose the photos again':attachment.uploading?'Uploading '+attachment.done+' / '+attachment.items.length+'…':attachment.items.length+' photos ready',p);}
 else if(['audio','video','document'].includes(attachment.kind))el('span',(attachment.kind==='document'?'PDF · ':attachment.kind==='video'?'▶ ':'♫ ')+attachment.name,p);
 else{const im=el('img',null,p);im.src=attachment.preview||'/api/photos/'+attachment.id;im.alt='Photo to send';}
 if(!attachment.id&&attachment.kind!=='photos')el('span',attachment.failed?'Upload failed · choose the file again':'Uploading…',p);
 btn('Remove',p,()=>{window.OurVideos?.cancelDraft(attachment);releaseAttachment(attachment);attachment=null;paintAttachment();});}

function outboxKey(who,id){return 'our-place:outbox:v1:'+who+':'+id;}
function saveOutbox(m){try{localStorage.setItem(outboxKey(m.author,m.id),JSON.stringify(m));return true;}catch{return false;}}
function removeOutbox(who,id){try{localStorage.removeItem(outboxKey(who,id));}catch{}}
function restoreOutbox(){
 if(!state||outboxOwner===state.who)return;outboxOwner=state.who;
 try{const prefix=outboxKey(state.who,''),restored=[];for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
  try{const m=JSON.parse(localStorage.getItem(key));if(m.author!==state.who||typeof m.id!=='string'||key!==outboxKey(m.author,m.id)||typeof m.payload?.text!=='string')continue;m.status='failed-local';restored.push(m);}catch{}
 }for(const m of restored.sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))))if(!pending.has(m.id))pending.set(m.id,m);
 }catch{outboxOwner=null;}
}
async function drainOutbox(){
 if(outboxDraining||!state||document.hidden||navigator.onLine===false)return;
 const epoch=sessionEpoch;outboxDraining=true;
 try{for(const m of pending.values()){
  if(epoch!==sessionEpoch||!state||navigator.onLine===false)break;
  if(m.author!==state.who||m.status==='sent'||m.autoRetry===false||delivering.has(m.id))continue;
  if(Date.now()<(m.retryAt||0))break;
  if(!await deliver(m,true))break;
 }}finally{outboxDraining=false;}
}
async function deliver(m,automatic=false){
 if(!state||m.author!==state.who||delivering.has(m.id))return false;
 const epoch=sessionEpoch,who=state.who;delivering.add(m.id);
 const current=()=>epoch===sessionEpoch&&state?.who===who;
 try{
  m.status='sending';m.aiId||=crypto.randomUUID();pending.set(m.id,m);
  if(!saveOutbox(m)){m.status='failed-local';m.autoRetry=false;paintFeed();error('Could not save message. Your text is still here.');return false;}
  paintFeed();
  try{await command('message',m.payload,m.id);}catch(e){
   // A realtime acknowledgement may have arrived before the HTTP response was lost.
   if(m.confirmed){removeOutbox(who,m.id);return true;}
   m.status='failed-local';m.autoRetry=!e.status||e.status>=500||e.status===401||e.status===408||e.status===429;
   m.attempts=(m.attempts||0)+1;m.retryAt=Date.now()+Math.min(30000,1000*2**Math.min(m.attempts,5));saveOutbox(m);
   if(current()){paintFeed();if(!m.autoRetry&&(!automatic||m.attempts===1))error(e);}
   return false;
  }
  removeOutbox(who,m.id);m.status='sent';m.autoRetry=false;
  if(!current())return true;paintFeed();
  if(m.ask){try{await command('ai.ask',{prompt:m.text||'We shared a photo. Ask us what we would like to discuss; you cannot see it unless explicitly attached for AI.',image:m.inspect?m.image:undefined,session:true},m.aiId);}catch(e){if(current())error('Message sent. Echo could not reply.');}}
  if(current())try{await sync();}catch{info('Message sent. Reconnecting to the conversation…');}
  return true;
 }finally{delivering.delete(m.id);}
}
$('#composer').onsubmit=async e=>{e.preventDefault();if(sending||!state)return;if(attachment&&(!attachment.id||attachment.uploading||attachment.failed)){error('Wait for the attachment to finish uploading, or remove it before sending.');return;}const value=$('#compose').value.trim()||(attachment?.kind==='audio'?attachment.name:'');if(!value&&!attachment)return;sendTyping(false);sending=true;const video=attachment?.kind==='video'?attachment.id:undefined,audio=attachment?.kind==='audio'?attachment.id:undefined,documentId=attachment?.kind==='document'?attachment.id:undefined,images=attachment?.kind==='photos'?attachment.items.map(x=>x.id):undefined,img=audio||video||documentId?undefined:attachment?.id,ask=$('#ask').checked,m={id:crypto.randomUUID(),aiId:crypto.randomUUID(),author:state.who,createdAt:new Date().toISOString(),text:value,image:img,images,document:documentId,documentName:attachment?.name,documentSize:attachment?.size,video,audio,audioMime:audio?'audio/mpeg':undefined,reply:reply?.id,status:'sending',payload:{text:value,image:img,images,document:documentId,video,audio,reply:reply?.id},ask,inspect:!!attachment?.ai};if(!saveOutbox(m)){sending=false;error('Could not save message. Your text is still here.');return;}$('#compose').value='';$('#compose').focus?.({preventScroll:true});releaseAttachment(attachment);attachment=null;reply=null;paintReply();paintAttachment();sending=false;pending.set(m.id,m);paintFeed();await drainOutbox();};
$('#compose').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){$('#composer').requestSubmit();}};
// Preserve the active text field while Send is tapped, before the browser moves focus.
$('#send').addEventListener('pointerdown',e=>{if(e.button===0&&document.activeElement===$('#compose'))e.preventDefault();});
let keyboardDismissTap=null;
const blankChatTarget=target=>!target.closest('button,a,input,textarea,select,summary,details,[role="button"],.bubble,.activity');
$('#timeline').addEventListener('pointerdown',e=>{keyboardDismissTap=document.activeElement===$('#compose')&&e.isPrimary&&e.button===0&&blankChatTarget(e.target)?{id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now()}:null;});
$('#timeline').addEventListener('pointermove',e=>{if(keyboardDismissTap&&Math.hypot(e.clientX-keyboardDismissTap.x,e.clientY-keyboardDismissTap.y)>8)keyboardDismissTap=null;});
$('#timeline').addEventListener('pointercancel',()=>keyboardDismissTap=null);
$('#timeline').addEventListener('scroll',()=>keyboardDismissTap=null,{passive:true});
$('#timeline').addEventListener('pointerup',e=>{const tap=keyboardDismissTap;keyboardDismissTap=null;if(tap&&tap.id===e.pointerId&&performance.now()-tap.at<450&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=8&&blankChatTarget(e.target))$('#compose').blur();});
window.OurVoice?.init({button:$('#photo'),canStart:()=>!!state&&!attachment&&!sending,isCurrent:()=>state?.who,send:async(blob)=>{
 const owner=state?.who,epoch=sessionEpoch,replyId=reply?.id;if(!owner)throw Error('Sign in first.');
 const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Could not read recording.'));r.readAsDataURL(blob);});
 if(epoch!==sessionEpoch)throw Error('Account changed.');const uploaded=await api('voices',{data,mime:blob.type});
 if(epoch!==sessionEpoch)throw Error('Account changed.');
 const m={id:crypto.randomUUID(),author:owner,createdAt:new Date().toISOString(),text:'',audio:uploaded.id,reply:replyId,status:'sending',payload:{text:'',audio:uploaded.id,reply:replyId},ask:false};
 if(!saveOutbox(m))throw Error('Could not save recording for sending. Please retry.');
 reply=null;paintReply();pending.set(m.id,m);paintFeed();drainOutbox();
}});
const attachmentMenu=el('dialog',null,document.body,'attachment-menu');el('h3','Add to chat',attachmentMenu);btn('Photos · up to 10',attachmentMenu,()=>{attachmentMenu.close();$('#upload').click();});const cameraInput=el('input',null,document.body);cameraInput.type='file';cameraInput.accept='image/*';cameraInput.setAttribute('capture','environment');cameraInput.hidden=true;cameraInput.id='chat-camera';btn('Camera',attachmentMenu,()=>{attachmentMenu.close();cameraInput.click();});const musicInput=el('input',null,document.body);musicInput.type='file';musicInput.accept='.mp3,audio/mpeg';musicInput.hidden=true;btn('Audio file · MP3',attachmentMenu,()=>{attachmentMenu.close();musicInput.click();});btn('Video · up to 20 MB',attachmentMenu,()=>{attachmentMenu.close();window.OurVideos.choose();});btn('Video storage',attachmentMenu,()=>{attachmentMenu.close();window.OurVideos.storage();});btn('Cancel',attachmentMenu,()=>attachmentMenu.close());$('#photo').onclick=()=>attachmentMenu.showModal();
 musicInput.onchange=async()=>{const file=musicInput.files[0];musicInput.value='';if(!file||!state)return;const epoch=sessionEpoch;if(file.size>20*1024*1024||!file.name.toLowerCase().endsWith('.mp3')){error('Choose an MP3 file up to 20 MB.');return;}window.OurVideos?.cancelDraft(attachment);releaseAttachment(attachment);const draft={kind:'audio',name:file.name.slice(0,200)};attachment=draft;paintAttachment();try{const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Could not read audio file.'));r.readAsDataURL(file);});if(epoch!==sessionEpoch||attachment!==draft)return;const uploaded=await upload('voices',{data,mime:'audio/mpeg'});if(epoch!==sessionEpoch||attachment!==draft)return;draft.id=uploaded.id;paintAttachment();}catch(e){if(epoch===sessionEpoch&&attachment===draft){draft.failed=true;paintAttachment();error(e);}}};
 $('#upload').onchange=()=>{const files=[...$('#upload').files];$('#upload').value='';return prepareChatPhotos(files);};
 cameraInput.onchange=()=>{const files=[...cameraInput.files];cameraInput.value='';return prepareChatPhotos(files,true);};
 async function prepareChatPhotos(files,fromCamera=false){if(!files.length||!state)return;if(files.length>10){error('Choose up to 10 photos at a time.');return;}if(files.some(f=>!['image/jpeg','image/png','image/webp','image/gif'].includes(f.type)||f.size>(fromCamera?20:5)*1024*1024)){error(fromCamera?'Choose a camera photo up to 20 MB.':'Choose JPG, PNG, WebP or GIF files up to 5 MB each.');return;}const epoch=sessionEpoch;window.OurVideos?.cancelDraft(attachment);releaseAttachment(attachment);const draft={kind:'photos',items:files.map(file=>({file,preview:URL.createObjectURL(file)})),uploading:true,done:0};attachment=draft;paintAttachment();try{for(const item of draft.items){let data;if(item.file.type==='image/gif')data=await readFileData(item.file);else{const bitmap=await createImageBitmap(item.file),scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();data=canvas.toDataURL('image/jpeg',.78).split(',')[1];}if(epoch!==sessionEpoch||attachment!==draft)return;const uploaded=await upload('photos',{data});if(epoch!==sessionEpoch||attachment!==draft)return;item.id=uploaded.id;draft.done++;paintAttachment();}draft.id=draft.items[0].id;draft.uploading=false;paintAttachment();}catch(e){if(epoch===sessionEpoch&&attachment===draft){draft.failed=true;draft.uploading=false;paintAttachment();error(e);}}};
 function readFileData(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Could not read this file.'));r.readAsDataURL(file);});}
 const pdfInput=el('input',null,document.body);pdfInput.type='file';pdfInput.accept='.pdf,application/pdf';pdfInput.hidden=true;const pdfButton=btn('PDF document · up to 10 MB',attachmentMenu,()=>{attachmentMenu.close();pdfInput.click();});attachmentMenu.insertBefore(pdfButton,attachmentMenu.lastElementChild.previousElementSibling);
 pdfInput.onchange=async()=>{const file=pdfInput.files[0];pdfInput.value='';if(!file||!state)return;if(!/\.pdf$/i.test(file.name)||file.size>10*1024*1024){error('Choose a PDF up to 10 MB.');return;}const epoch=sessionEpoch;window.OurVideos?.cancelDraft(attachment);releaseAttachment(attachment);const draft={kind:'document',name:file.name,size:file.size};attachment=draft;paintAttachment();try{const data=await readFileData(file);if(epoch!==sessionEpoch||attachment!==draft)return;const uploaded=await upload('documents',{data,name:file.name});if(epoch!==sessionEpoch||attachment!==draft)return;Object.assign(draft,uploaded);paintAttachment();}catch(e){if(epoch===sessionEpoch&&attachment===draft){draft.failed=true;paintAttachment();error(e);}}};
$('#ask').onchange=async()=>{const value=$('#ask').checked;$('#ask').disabled=true;try{await command('echo.invite',{value});await sync();}catch(e){error(e);paint();}};
async function pause(){await command('pause',{value:!state.pauses.includes(state.who)});await sync();}$('#pause').onclick=()=>pause().catch(error);$('#silence').onclick=$('#pause').onclick;$('#stop').onclick=()=>command('ai.cancel').then(sync).catch(error);
$('#memory')?.remove();
el('style',`
#our-place-trial .echo-profile-trigger{padding:0;min-height:34px;align-self:flex-start;position:relative}
#our-place-trial .echo-profile-trigger::after{content:"";position:absolute;inset:-5px}
#our-place-trial .echo-profile-trigger:focus-visible{outline:2px solid #D1B078;outline-offset:3px}
#our-place-trial .echo-profile{width:min(420px,calc(100vw - 32px));box-sizing:border-box;max-height:85dvh;overflow:auto;padding:24px}
#our-place-trial .echo-profile-heading{display:flex;align-items:center;gap:14px}
#our-place-trial .echo-profile-heading h2{margin:0;color:#D1B078}
#our-place-trial .echo-profile-symbol{display:grid;place-items:center;width:56px;height:56px;flex-shrink:0;border-radius:50%;background:#3e3222;border:1px solid #90754a;color:#edce96;font-size:30px}
#our-place-trial .echo-profile-close{margin-left:auto;min-width:44px;font-size:24px;padding:4px}
#our-place-trial .echo-profile p{line-height:1.65}
#our-place-trial .echo-profile-memory{border-top:1px solid #51404d;padding-top:16px;margin-top:20px}
#our-place-trial .echo-profile-memory summary{cursor:pointer;min-height:44px;color:#D1B078}
#our-place-trial .echo-profile-memory li{margin:10px 0;line-height:1.6}
@media(max-width:600px){#our-place-trial .echo-profile-trigger{min-height:27px}}
`,document.head);
function paintEchoProfile(){const status=$('#echo-profile-status');if(status&&state)status.textContent=$('#echo-status').textContent;}
function openEchoProfile(){
 if(!state||$('#echo-profile'))return;
 const opener=document.activeElement,dialog=el('dialog',null,$('#our-place-trial'),'echo-profile');
 dialog.id='echo-profile';dialog.setAttribute('aria-labelledby','echo-profile-title');
 const heading=el('div',null,dialog,'echo-profile-heading');
 el('span','✦',heading,'echo-profile-symbol').setAttribute('aria-hidden','true');
 el('h2','Echo',heading).id='echo-profile-title';
 const close=btn('×',heading,()=>dialog.close(),'echo-profile-close');close.setAttribute('aria-label','Close Echo profile');
 el('p','Your AI companion in Our Place — here to talk, play, and help you plan together.',dialog);
 const status=el('p','',dialog,'muted');status.id='echo-profile-status';status.setAttribute('role','status');paintEchoProfile();
 const memory=el('details',null,dialog,'echo-profile-memory');el('summary','Memory & context',memory);
 el('p','What Echo can use when replying:',memory,'muted');
 const list=el('ul',null,memory);
 for(const text of ['Up to 50 recent shared messages.','The current activity.','Up to 30 notes marked as memory.'])el('li',text,list);
 el('p','Just Us messages are excluded. Older chat is saved, but it is not all sent with every request.',memory,'muted');
 el('p','To choose what Echo remembers from Our Space, edit a post and open Echo memory.',memory,'muted');
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
 dialog.showModal();close.focus({preventScroll:true});
}
$('#recall').onclick=()=>command('ai.ask',{prompt:'What are our current plans and where did we stop? Only use the memories available to you.',once:state.pauses.length>0}).then(sync).catch(error);
async function loadOlder(){if(historyBusy||historyEnd)return;const first=[...older,...state.messages].sort((a,b)=>a.sequence-b.sequence)[0];if(!first)return;const epoch=sessionEpoch;historyBusy=true;$('#older').disabled=true;$('#load-earlier').disabled=true;$('#history-status').hidden=false;$('#history-status').textContent='Loading earlier messages…';try{const batch=await api('history?before='+encodeURIComponent(first.sequence));if(epoch!==sessionEpoch||!state)return;const mark=PlaceScroll.capture($('#timeline'));mark.end=false;historyHold?.stop();if(tab==='chat')historyHold=PlaceScroll.hold($('#timeline'),mark);older=[...new Map([...batch,...older].map(m=>[m.id,m])).values()].sort((a,b)=>a.sequence-b.sequence);historyEnd=batch.length===0;paintFeed();if(tab==='chat')historyHold.restore();$('#history-status').textContent=historyEnd?'Beginning of your conversation':'';$('#history-status').hidden=historyEnd&&$('#timeline').scrollTop>24;}catch(e){if(epoch!==sessionEpoch)return;$('#history-status').textContent='Could not load earlier messages. Use More → Earlier messages to retry.';error(e);}finally{if(epoch===sessionEpoch){historyBusy=false;$('#older').disabled=historyEnd;$('#load-earlier').disabled=historyEnd;}}}
$('#older').onclick=$('#load-earlier').onclick=loadOlder;
function paintPins(){const root=$('#pinned');root.replaceChildren();const pins=state.pins||[];root.hidden=!pins.length||!followupsOpen;if(!pins.length)return;el('summary','Pinned · '+pins.length,root);for(const pin of pins){const row=el('div',null,root,'row');btn(pin.author+': '+pin.text.slice(0,90),row,()=>{closeFollowups();return openSource(pin.id);},'grow');btn('Unpin',row,()=>command('message.pin',{id:pin.id,value:false}).then(sync));}}
function activities(){return state?.activities??(state?.activity?[state.activity]:[]);}
function paintActivity(){const feed=$('#feed'),loaded=[...older,...state.messages].filter(m=>Number.isFinite(m.sequence)),first=loaded.length?Math.min(...loaded.map(m=>m.sequence)):Infinity,all=activities().filter(a=>historyEnd||(a.afterSequence??0)>=first||(!loaded.length&&(a.afterSequence??0)===0));for(const [id,node]of activityNodes)if(!all.some(a=>a.id===id)){node.remove();activityNodes.delete(id);}
 for(const a of all){let node=activityNodes.get(a.id);if(!node){node=document.createElement('div');node.dataset.activity=a.id;activityNodes.set(a.id,node);}renderActivity(a,node);const after=[...feed.querySelectorAll('[data-message]')].find(m=>Number(m.dataset.sequence)>(a.afterSequence??0));feed.insertBefore(node,after||null);}
 updateActivityReminder();
}
function updateActivityReminder(){const active=activities().filter(a=>a.status==='active'),root=$('#activity-reminder');const pending=(state?.proposals||[]).filter(p=>p.type!=='quiz');const count=active.length+pending.length+(state?.pins?.length||0)+(state?.personal?.reminders?.length||0);if(!count)followupsOpen=false;$('#followup-count').textContent=count;$('#followups').disabled=!count;$('#followups').setAttribute('aria-label',count+' reminders');$('#followups').setAttribute('aria-expanded',String(followupsOpen));window.OurPersonal?.showReminders(followupsOpen&&tab==='chat');root.hidden=(!active.length&&!pending.length)||tab!=='chat'||!followupsOpen;$('#resume-activities').hidden=!active.length;if(root.hidden||!active.length)return;const a=active[0];$('#resume-activities').textContent=active.length>1?'Activities · '+active.length:(a.canAnswer??a.target===state.who)?'Continue quiz · '+(a.index+1)+'/'+a.total:'Waiting for '+(a.waitingFor||[a.target]).join(' & ')+' · '+(a.index+1)+'/'+a.total;
}
async function resumeActivity(id){closeFollowups();const epoch=sessionEpoch;while(!activityNodes.get(id)?.isConnected&&!historyEnd&&!historyBusy&&state&&epoch===sessionEpoch){const before=older.length;await loadOlder();if(older.length===before)break;}if(epoch!==sessionEpoch)return;const node=activityNodes.get(id);if(node?.isConnected){historyHold?.stop();const root=$('#timeline');root.scrollTop+=node.getBoundingClientRect().top-root.getBoundingClientRect().top;}updateActivityReminder();}
$('#resume-activities').onclick=()=>{const active=activities().filter(a=>a.status==='active');if(active.length===1)return resumeActivity(active[0].id);const list=$('#activity-list');list.replaceChildren();list.hidden=!list.hidden;for(const a of active)btn((a.title||'Quiz')+' · '+(a.participants||[a.target]).join(' & ')+' · '+(a.index+1)+'/'+a.total,list,()=>resumeActivity(a.id));};
function renderActivity(a,parent){
 const signature=JSON.stringify([a,state.pauses,state.who]);if(parent.dataset.signature===signature)return;
 parent.dataset.signature=signature;const key=a?.id+':'+a?.index;
 const previousInput=parent.querySelector('.free-answer'),answer=parent.dataset.question===key?(previousInput?.value??''):'';
 const focused=previousInput&&document.activeElement===previousInput;parent.dataset.question=key;parent.replaceChildren();if(!a)return;
 const participants=a.participants||[a.target],label=participants.join(' & '),mine=participants.includes(state.who),answered=(a.answeredBy||[]).includes(state.who);
 const card=el('section',null,parent,'activity');if(!(a.afterSequence>0))el('p','Earlier round · original position unavailable',card,'muted');el('div',(a.host||a.owner)+' → '+label,card,'label');
 const feedback=(a.feedback||[]).filter(f=>f.status==='sent').at(-1),pending=(a.feedback||[]).some(f=>f.status==='running');
 if(feedback){const reaction=el('div',null,card,'activity-reaction');el('div','✦ Echo',reaction,'label');el('p',feedback.text,reaction).dir='auto';}
 if(pending)el('p','Echo is reacting…',card,'muted');
 if(a.status!=='active'){
  el('h3',a.status==='completed'?'Round complete':'Round ended early',card);
  el('p',a.answers.length+' / '+(a.total*participants.length)+' answers'+(a.max?' · '+a.score+' / '+a.max+' points':' · Just for fun'),card);
  if(a.answers.length){const history=el('details',null,card);el('summary',participants.length>1?'Your shared answers':'Your answers',history);
  for(const v of a.answers)el('p',(participants.length>1?v.by+': ':'')+v.q+' → '+v.answer,history).dir='auto';}else el('p','No answers were submitted.',card,'muted');
  if(mine){
   if(!pending&&a.answers.length&&!(a.feedback||[]).some(f=>f.final&&f.status==='sent'))btn('Ask Echo to wrap up',card,()=>command('quiz.react',{activity:a.id}).then(sync));
   if(a.sharedPost)el('p','Shared to wall',card,'muted');
   else btn('Share to wall',card,()=>command('quiz.share',{activity:a.id}).then(sync));
  }
  return;
 }
 const paused=a.pauses.length||state.pauses.length;
 el('h3',paused?'Paused — your place is kept':'A question for '+label,card);
 if(paused)el('p','Paused by '+[...new Set([...a.pauses,...state.pauses])].join(' & ')+'. Each person must release their own pause.',card,'muted');
 el('div','Question '+(a.index+1)+' of '+a.total+(a.max?' · '+a.score+' / '+a.max+' points':' · Just for fun'),card,'muted');
 el('h3',a.current.q,card).dir='auto';const disabled=!!paused||!mine||answered;
 if(participants.length>1)for(const name of participants)el('p',name+' · '+((a.answeredBy||[]).includes(name)?'Answered':'Waiting for an answer'),card,'muted');
 if(!mine)el('p','Waiting for '+label+' to answer.',card,'muted');
 if(answered)el('p','Your answer is saved. Waiting for '+(a.waitingFor||[]).join(' & ')+'.',card,'muted');
 const submit=async data=>{await command('quiz.answer',{activity:a.id,index:a.index,...data});await sync();};
 if(mine&&!answered&&a.current.options.length){
  const opts=el('div',null,card,'options');a.current.options.forEach((o,i)=>{const b=btn(o,opts,()=>submit({option:i}));b.dir='auto';b.disabled=disabled;});
 }else if(mine&&!answered){
  const form=el('form',null,card,'row'),input=el('input',null,form,'grow');input.classList.add('free-answer');input.dir='auto';input.placeholder='Your answer…';input.setAttribute('aria-label','Your answer');input.required=true;input.maxLength=1000;input.value=answer;input.disabled=disabled;
  const b=el('button','Answer',form);b.disabled=disabled;form.onsubmit=e=>{e.preventDefault();submit({answer:input.value}).catch(error);};if(focused)input.focus({preventScroll:true});
 }
 const controls=el('div',null,card,'row toolbar');
 btn(a.pauses.includes(state.who)?'Resume my activity permission':'Pause activity',controls,()=>command('quiz.pause',{activity:a.id,value:!a.pauses.includes(state.who)}).then(sync));
 btn('End',controls,()=>command('quiz.end',{activity:a.id}).then(sync));
}
$('#space-generate').onsubmit=async e=>{e.preventDefault();const b=$('#echo-generate');if(b.disabled)return;b.disabled=true;$('#echo-generate-post').disabled=true;const publish=e.submitter?.id==='echo-generate-post';wall.saveDraft();try{const result=await command('ai.ask',{purpose:'space',publish,prompt:$('#space-prompt').value.trim()||'Choose an original idea for the selected post type.',compose:{kind:$('#echo-post-kind').value,length:$('#echo-post-length').value,tone:$('#echo-post-tone').value,sources:$('#echo-post-sources').value,genre:$('#echo-post-genre').value,characters:$('#echo-post-characters').value,puzzleType:$('#echo-post-puzzleType').value,difficulty:$('#echo-post-difficulty').value},once:state.pauses.length>0});$('#echo-compose-status').dataset.job=result.job;$('#echo-compose-status').textContent=publish?'Creating and publishing as Echo… You can close this window.':'Preparing your draft… You can close this window and come back.';await sync();}catch(e){$('#echo-compose-status').textContent=e.message;error(e);b.disabled=false;$('#echo-generate-post').disabled=false;}};

$('#our-place-trial').append($('#echo-compose-dialog'));
$('#wall-create-echo').onclick=()=>$('#echo-compose-dialog').showModal();
$('#echo-compose-close').onclick=()=>$('#echo-compose-dialog').close();

function paintProposals(){const status=$('#echo-compose-status'),job=status.dataset.job;if(job&&!state.jobs.some(j=>j.id===job)){const done=state.proposals.find(p=>p.job===job);status.textContent=state.items.some(p=>p.echoProposal?.job===job)?'Published as Echo.':done?(done.publishDeferred?'Your space filled up. Your draft is saved below; free a post slot before publishing.':'Your draft is ready. Review it below.'):((state.composeFailures??[]).find(f=>f.job===job)?.message||'This draft was interrupted before it could be saved. Your choices are still here.');delete status.dataset.job;$('#echo-generate').disabled=false;$('#echo-generate-post').disabled=false;}for(const id of ['proposals','space-proposals']){const root=$('#'+id);root.replaceChildren();state.proposals.filter(p=>p.type==='item').forEach(p=>{if(id==='space-proposals'){const card=el('section',null,root,'echo-draft-card');el('span','DRAFT · NOT PUBLISHED',card,'label');const prose=el('div',null,card,'proposal-content');prose.dir='auto';window.OurPostText(prose,p.title);if(p.activity){el('p','Solve together · '+p.activity.difficulty+' · 3 hidden hints and an explained solution',card,'muted');const secrets=el('details',null,card);el('summary','Review hints & solution (spoilers)',secrets);for(const h of p.activity.hints)el('p',h,secrets);el('p',p.activity.answer,secrets);el('p',p.activity.explanation,secrets);}btn('Use & edit draft',card,()=>{$('#echo-compose-dialog').close();wall.useSuggestion(p);},'primary');btn('Different idea',card,()=>{const topic=$('#space-prompt');topic.value=(topic.value.slice(0,1500)+'\nTry a genuinely different idea and opening.').trim();wall.saveDraft();$('#space-generate').requestSubmit();});btn('Discard suggestion',card,async()=>{try{await command('proposal.dismiss',{job:p.job,index:p.index});$('#echo-compose-status').textContent='Suggestion discarded.';await sync();}catch(e){error(e);}});}else{const b=btn('✦ Suggested '+(p.itemType||'idea').toLowerCase()+' · '+p.title.split('\n')[0].slice(0,80),root,()=>openProposal(p),'proposal-reminder');b.dir='auto';}});}}

function openProposal(p){
 closeFollowups();const dialog=el('dialog',null,$('#our-place-trial'),'proposal-dialog');dialog.setAttribute('aria-label','Echo suggestion');
 el('h2','Suggestion from Echo',dialog);el('p','Not scheduled or saved yet.',dialog,'muted');el('div',p.title,dialog,'proposal-content').dir='auto';
 const status=el('p','',dialog);status.setAttribute('role','alert');const actions=el('div',null,dialog,'row');
 let busy=false;const finish=async type=>{if(busy)return;busy=true;save.disabled=dismiss.disabled=true;try{await command(type,{job:p.job,index:p.index});dialog.close();await sync();info(type==='proposal.accept'?'Saved to Our Space.':'Suggestion dismissed.');}catch(e){status.textContent=e.message;}finally{busy=false;save.disabled=dismiss.disabled=false;}};
 const save=btn('Use & edit draft',actions,()=>{dialog.close();wall.useSuggestion(p);},'primary');const dismiss=btn('Dismiss',actions,()=>finish('proposal.dismiss'));const back=btn('Back',actions,()=>dialog.close());
 dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.showModal();back.focus({preventScroll:true});
}
async function accept(p){const r=await command('proposal.accept',{job:p.job,index:p.index});await sync();goto('space');}
window.OurFiles?.init({api,getState:()=>state});
window.OurPlaylist.init({command,api,sync,error,async share(audio,title){
 if(!state)throw Error('Sign in before sharing a song.');
 const m={id:crypto.randomUUID(),author:state.who,createdAt:new Date().toISOString(),text:title,audio,audioMime:'audio/mpeg',status:'sending',payload:{text:title,audio},ask:false};
 if(!saveOutbox(m))throw Error('Could not save this song to the message queue. Please try again.');
 pending.set(m.id,m);paintFeed();
 return deliver(m);
}});
const wall=OurWall({getState:()=>state,api,command,sync,goto,info,error,el,btn,categories,getFilter:()=>filter,setFilter:v=>filter=v,openSource});
function paintItems(){wall.paint();}
function editItem(item){wall.edit(item);}
$('.room-tools').addEventListener('toggle',()=>{if($('.room-tools').open)$('.tools-content').append($('#echo-status'),$('#invite-hint'));});
$('.room-tools').addEventListener('click',e=>{if(e.target.closest('button,a'))$('.room-tools').open=false;});$('#space-search').oninput=paintItems;const confirmedReads=new Map();let confirmedReadOwner=null;
function reconcileReads(next){
 if(confirmedReadOwner!==next.who){confirmedReads.clear();confirmedReadOwner=next.who;}
 for(const m of next.messages||[])if(m.readAt)confirmedReads.set(m.id,m.readAt);
 for(const m of [...older,...(next.messages||[])])if(confirmedReads.has(m.id))m.readAt=confirmedReads.get(m.id);
 next.unreadMessages=(next.unreadMessages||[]).filter(m=>!confirmedReads.has(m.id));
}
let unreadOwner=null,unreadKnown=new Set(),unreadPulse=null;
function resetUnread(){window.OurGameUI?.unread?.(0);confirmedReads.clear();confirmedReadOwner=null;unreadOwner=null;unreadKnown.clear();clearTimeout(unreadPulse);const b=$('[data-tab="chat"]');b.classList.remove('chat-arrival');b.querySelector('.chat-unread')?.remove();b.setAttribute('aria-label','Our Chat');}
function paintUnread(){
 const b=$('[data-tab="chat"]'),messages=state?.unreadMessages||[];window.OurGameUI?.unread?.(messages.length);
 const arrival=unreadOwner===state?.who&&messages.some(m=>!unreadKnown.has(m.id));
 unreadOwner=state?.who;unreadKnown=new Set(messages.map(m=>m.id));
 let badge=b.querySelector('.chat-unread');if(!badge){badge=el('span',null,b,'chat-unread');badge.setAttribute('aria-hidden','true');}
 badge.hidden=!messages.length;badge.textContent=messages.length>99?'99+':String(messages.length);
 b.setAttribute('aria-label','Our Chat'+(messages.length?', '+messages.length+' unread messages':''));
 if(arrival&&tab!=='chat'&&!document.hidden){clearTimeout(unreadPulse);b.classList.remove('chat-arrival');void b.offsetWidth;b.classList.add('chat-arrival');unreadPulse=setTimeout(()=>b.classList.remove('chat-arrival'),1800);}
 updateLatest();
}
function applyReadReceipt(r){
 if(!state)return;
 for(const id of r.ids)confirmedReads.set(id,r.at);
 for(const m of [...older,...state.messages])if(r.ids.includes(m.id)&&m.author!==r.reader)m.readAt=r.at;
 if(r.reader===state.who){state.unreadMessages=(state.unreadMessages||[]).filter(m=>!r.ids.includes(m.id));paintUnread();}
}
function hasMessageBelow(f){
 const edge=f.getBoundingClientRect().bottom;
 return [...f.querySelectorAll('.message .bubble')].some(b=>{const r=b.getBoundingClientRect();return r.height>0&&r.bottom>edge+2;});
}
function toggleMessageDetails(row){
 const f=$('#timeline'),follow=!hasMessageBelow(f);
 row.classList.toggle('message-selected');
 if(follow){readingHold?.stop();readingRestoring=false;historyHold?.stop();
  const overflow=row.getBoundingClientRect().bottom-f.getBoundingClientRect().bottom+8;
  if(overflow>0)f.scrollTop+=overflow;
 }
 updateLatest();
}
function updateLatest(){const f=$('#timeline'),away=hasMessageBelow(f),edge=f.getBoundingClientRect().bottom,below=new Set([...f.querySelectorAll('.message')].filter(row=>{const r=row.querySelector('.bubble')?.getBoundingClientRect();return r&&r.height>0&&r.bottom>edge+2;}).map(row=>row.dataset.message)),count=(state?.unreadMessages||[]).filter(m=>below.has(m.id)).length;
 for(const id of ['#latest','#jump-latest']){const b=$(id);b.hidden=!away;b.textContent=count?'↓ '+count+' new message'+(count===1?'':'s'):'Latest messages ↓';}
}
async function jumpToUnread(){
 const f=$('#timeline');
 readingHold?.stop();readingRestoring=false;historyHold?.stop();
 // Follow the real end through late image sizes and keyboard viewport changes.
 readingHold=PlaceScroll.hold(f,{end:true},true);readingHold.restore();updateLatest();
}
$('#latest').onclick=$('#jump-latest').onclick=()=>jumpToUnread().catch(error);
$('#timeline').addEventListener('scroll',saveReading,{passive:true});
$('#timeline').addEventListener('scrollend',saveReading,{passive:true});
$('#timeline').onscroll=()=>{if(historyEnd)$('#history-status').hidden=$('#timeline').scrollTop>24;updateLatest();updateActivityReminder();};

let sourceHighlightTimer=null,sourceHighlightRow=null;
function clearSourceHighlight(){clearTimeout(sourceHighlightTimer);sourceHighlightTimer=null;sourceHighlightRow?.classList.remove('source-highlight');sourceHighlightRow=null;}
function showSourceHighlight(row){
 clearSourceHighlight();if(!row)return;sourceHighlightRow=row;row.classList.add('source-highlight');
 sourceHighlightTimer=setTimeout(clearSourceHighlight,2200);
}
// Search and source navigation extend the same contiguous history as normal paging.
// Never insert an isolated old row: it would create a gap and move the paging cursor past it.
async function loadMessageContext(message,isCurrent=()=>true){
 const epoch=sessionEpoch,active=()=>epoch===sessionEpoch&&!!state&&isCurrent();
 if(!active())return false;
 while(active()){
  const first=[...older,...state.messages].filter(m=>Number.isFinite(m.sequence)).sort((a,b)=>a.sequence-b.sequence)[0];
  if(!first||!Number.isFinite(message.sequence)||first.sequence<=message.sequence)break;
  const batch=await api('history?before='+encodeURIComponent(first.sequence));
  if(!active())return false;
  if(!batch.length||!batch.some(m=>m.sequence<first.sequence))throw Error('Could not load this part of the conversation. Please try again.');
  older=[...new Map([...batch,...older].map(m=>[m.id,m])).values()].sort((a,b)=>a.sequence-b.sequence);
  paintFeed();
 }
 if(!active())return false;
 older=[...new Map([...older,message].map(m=>[m.id,m])).values()].sort((a,b)=>a.sequence-b.sequence);
 paintFeed();return true;
}
async function openSource(id){const epoch=sessionEpoch;const m=[...older,...(state?.messages??[]),...pending.values()].find(x=>x.id===id)||await api('messages/'+encodeURIComponent(id));if(epoch!==sessionEpoch||!state)return;if(!m)throw Error('The original message is unavailable.');if(!await loadMessageContext(m,()=>epoch===sessionEpoch))return;goto('chat');paintFeed();const row=[...$('#feed').children].find(n=>n.dataset.message===id);row?.scrollIntoView({block:'center'});showSourceHighlight(row);}
$('#continue-play').onclick=()=>goto('chat');
let connectionProbe=null,connectionProbeController=null,lastProbeAt=-Infinity,resumeSource=null,resumeUntil=0;
async function probeConnection(force=false){
 if(!connectionWanted||document.hidden||navigator.onLine===false)return;
 if(!force&&source?.readyState===1&&Date.now()-lastEvent<2500)return;
 if(connectionProbe)return connectionProbe;
 const controller=new AbortController(),epoch=sessionEpoch,serial=snapshotSerial;
 connectionProbeController=controller;const timeout=setTimeout(()=>controller.abort(),4000);
 const task=(async()=>{try{
  const next=await api('state',undefined,controller.signal);
  if(controller.signal.aborted||epoch!==sessionEpoch||document.hidden)return;
  // This independent response carries real messages, even while EventSource is suspended.
  lastProbeAt=Date.now();if(serial===snapshotSerial)absorb(next);
  window.OurNotifications?.connection?.(true);window.OurNotifications?.refreshPresence?.();
  if(source?.readyState!==1)connect();
  await drainOutbox();
 }catch{}finally{clearTimeout(timeout);if(connectionProbe===task){connectionProbe=null;connectionProbeController=null;}}})();
 connectionProbe=task;return task;
}
function suspendConnectionProbe(){lastProbeAt=-Infinity;connectionProbeController?.abort();connectionProbeController=null;connectionProbe=null;}
async function recoverConnection(immediate=false){
 if(!connectionWanted||document.hidden||navigator.onLine===false)return;
 // Resume realtime immediately; a suspended transport may still report OPEN.
 if(immediate){
  connect.retryAt=0;connect.failures=0;clearTimeout(reconnectTimer);reconnectTimer=null;
  void probeConnection(true);
  window.OurNotifications?.refreshPresence?.();
  if(state&&recoverConnection.resumePending&&source?.readyState===1){
   // Keep a potentially healthy socket; replace it only if no real event resumes.
   const stream=source,observed=lastEvent,epoch=sessionEpoch;resumeSource=stream;resumeUntil=Date.now()+1500;
   setTimeout(()=>{if(epoch===sessionEpoch&&source===stream&&lastEvent===observed&&!document.hidden){resumeSource=null;resumeUntil=0;source.close();source=null;connect();}},1500);
  }
  // A CONNECTING socket from before suspension belongs to the old network.
  // Native reconnect can otherwise hold this page behind its 12-second guard.
  if(recoverConnection.resumePending&&source?.readyState!==1){source?.close();source=null;clearTimeout(reconnectTimer);reconnectTimer=null;}
  recoverConnection.resumePending=false;
 }
 if(!immediate&&Date.now()<recoveryAfter)return;
 connect();
 if(recoveryTask)return;
 const epoch=sessionEpoch;
 const task=(async()=>{try{await sync();if(epoch!==sessionEpoch||!state)return;connect();recoveryFailures=0;recoveryAfter=0;await drainOutbox();}catch{if(epoch===sessionEpoch){recoveryAfter=Date.now()+Math.min(30000,1000*2**Math.min(++recoveryFailures,5));if(state&&Date.now()-presenceReceivedAt>5000)paintPresence(false);}}})();
 recoveryTask=task;try{await task;}finally{if(recoveryTask===task)recoveryTask=null;}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){suspendConnectionProbe();clearTimeout(reconnectTimer);reconnectTimer=null;if(source?.readyState!==1){source?.close();source=null;}recoverConnection.resumePending=true;window.OurNotifications?.connection?.(false);}else recoverConnection(true);});window.addEventListener('focus',()=>recoverConnection(true));window.addEventListener('online',()=>recoverConnection(true));window.addEventListener('pageshow',e=>{if(e.persisted){recoverConnection.resumePending=true;recoverConnection(true);}});
window.addEventListener('offline',()=>{suspendConnectionProbe();clearTimeout(reconnectTimer);reconnectTimer=null;window.OurNotifications?.connection?.(false);source?.close();source=null;typingUntil=0;if(state){paintTyping();paintPresence(false);window.OurMedia?.connection(false);}});
setInterval(()=>{void probeConnection();},2000);
setInterval(()=>{if(!connectionWanted||document.hidden||navigator.onLine===false)return;if(!state||!source||source.readyState===2||Date.now()-lastEvent>(source.readyState===0?12000:20000))recoverConnection();else drainOutbox();},8000);
window.OurChatTools?.init({api,insert:loadMessageContext,clear:()=>{if(state)paintFeed();},stopReading:()=>{readingHold?.stop();readingRestoring=false;}});
window.OurComfort?.init({reply:message=>{reply=message;paintReply();$('#compose').focus();},refresh:async()=>{saveReading();location.reload();},sync:async()=>{const hold=tab==='chat'?PlaceScroll.hold($('#timeline')):null;try{await sync();if(state&&source?.readyState!==1)connect();}finally{hold?.restore();}},command,api,info: t=>error(t)});
const revealPanel=selector=>PlaceScroll.reveal($('.shell'),$(selector));
window.OurVideos?.init({api,error,refresh:sync,getAttachment:()=>attachment,setAttachment:draft=>{window.OurVideos?.cancelDraft(attachment);releaseAttachment(attachment);attachment=draft;paintAttachment();},changed:paintAttachment});
window.OurTouch?.init({api,error});
window.OurBuzz?.init({api,info: t=>error(t)});
window.OurOcho?.init({command,sync,goto,revealPanel});window.OurDomino?.init({command,sync,goto,revealPanel});window.OurBilliards?.init({command,sync,goto,revealPanel});window.OurWord?.init({api,command,sync,goto,revealPanel});
window.OurMedia?.init({api,command,sync,goto,info,revealPanel});window.OurPersonal?.init({api,command,sync,goto,info: t=>error(t)});window.OurCare?.init({api,command,sync,goto,error});window.OurForever?.init({api,command,sync,goto,error});window.OurCourt?.init({api,command,sync,goto,info,revealPanel});
window.readTracker=window.OurReads?.({getState:()=>state,isChat:()=>tab==='chat'&&!$('#chat').hidden,send:async ids=>{const epoch=sessionEpoch,result=await api('read',{ids});if(epoch===sessionEpoch){applyReadReceipt({...result,ids});}return result;}});
// Race the initial snapshot with the real receive transport; neither gates the other.
connect();
let openingFinished=false;
function finishOpening(){if(openingFinished)return;openingFinished=true;try{const saved=sessionStorage.getItem('our-place:tab');if(['together','space','care','forever'].includes(saved)&&tab==='chat'){history.replaceState({placeTab:saved},'');goto(saved,true);}}catch{}setTimeout(()=>{const splash=$('#welcome-splash');splash.classList.add('leaving');setTimeout(()=>{splash.hidden=true;window.dispatchEvent(new Event('our-place-ready'));},400);},Math.max(0,2000-(performance.now()-openingStarted)));}
// The sign-in form is shown only when the server says there is no session. While the
// connection is still waking up, the heart stays and the first load is retried.
function openPlace(tries=0){sync().then(()=>{connect();if(state)finishOpening();}).catch(e=>{
 if(openingFinished)return;if(state){error(e);finishOpening();return;}
 if(e.status&&e.status<500&&e.status!==429){finishOpening();return;}
 setTimeout(()=>{if(!openingFinished)openPlace(tries+1);},Math.min(4000,600*2**tries));
});}
setTimeout(()=>{if(!openingFinished)$('#welcome-splash small').textContent='Connecting…';},5000);
openPlace();
window.addEventListener('our-place-notification',event=>{Promise.resolve().then(async()=>{
 const target=event.detail;if(!state||!target)return;await sync();goto(target.tab);
 if(target.tab==='chat'){if(target.activity)resumeActivity(target.activity);else if(target.message)await openSource(target.message);}
 if(target.tab==='space'&&target.post){filter='All';$('#space-search').value='';paintItems();wall.openNotification(target);}
 if(target.tab==='together'&&['ocho','domino','word','billiards','media','court'].includes(target.game)){
 if(target.game==='court')window.OurCourt?.openNotification(target.caseId);
 else if(target.game==='media')window.OurMedia?.openNotification(target);
 else document.getElementById(target.game+'-open')?.click();
 const panel=document.getElementById(target.game+'-panel');
 if(target.game==='word')window.OurWord?.focusAttention();
 if(['ocho','domino','billiards'].includes(target.game))[...panel?.querySelectorAll('button')||[]].find(b=>/^(Play together|Together|With Safy|With Mahmoud)$/.test(b.textContent))?.click();
 }
}).catch(error);});
})();



