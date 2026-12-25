(()=>{'use strict';
const HUG_MOTION='/hug-motion.mp4';
const HANDS_MOTION='/hold-hands-motion.mp4';
// The two animations never change, so each phone keeps its own copy and does not download them on every open.
// Change this name whenever either file changes (tests check it).
const MOTION_CACHE='our-place-motion-5b06d33e2456';
let motionStore=null;
function motionCache(){return motionStore??=(async()=>{for(const name of await caches.keys())if(name.startsWith('our-place-motion-')&&name!==MOTION_CACHE)await caches.delete(name);return caches.open(MOTION_CACHE);})();}
async function motionSource(url){
 // Anything unexpected (private mode, no room, a failed download) falls back to the plain address, as before.
 try{const store=await motionCache();let saved=await store.match(url);
  if(!saved){const r=await fetch(url,{cache:'no-store'});if(r.status!==200)return url;const blob=await r.blob();if(!blob.size||blob.size!==Number(r.headers.get('content-length')||blob.size))return url;
   try{await store.put(url,new Response(blob,{headers:{'Content-Type':'video/mp4'}}));}catch{}return URL.createObjectURL(blob);}
  const blob=await saved.blob();return blob.size?URL.createObjectURL(new Blob([blob],{type:'video/mp4'})):url;
 }catch{return url;}
}
const host=document.querySelector('.conversation-window'),timeline=document.querySelector('#timeline');if(!host||!timeline)return;
const layer=document.createElement('div');layer.id='shared-touch';layer.setAttribute('data-no-tab-swipe','');layer.hidden=true;layer.setAttribute('aria-label','A shared touch');
// The same fingerprint outline is used for its resting, first-touch and filling layers.
const fingerprint='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=".85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 11a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4M14 13c0 2.38 0 6.38-1 9M8 16c.16-1.65.2-2.5.2-3a3.8 3.8 0 0 1 7.6 0c0 .5 0 1.35-.03 2M6 12a6 6 0 0 1 12 0c0 4.17-.32 7.36-1 10M4 15.6c.18-1.64.2-2.12.2-3.6a7.8 7.8 0 0 1 15.6 0c0 .56 0 1.28-.02 2M2 12a10 10 0 0 1 18-6M2.2 16c-.11 1.83-.4 3.6-.7 5M6 16c-.17 2.16-.56 4.32-1.1 6M9 20c-.13.7-.3 1.37-.5 2M20 18c-.13 1.5-.33 2.87-.6 4M22 10c.25 1.87.19 3.17.1 5"/></svg>';
layer.innerHTML='<button class="touch-close" aria-label="Close shared touch">×</button><div class="touch-light"></div><div class="touch-wave"></div><div class="touch-stage"><div class="touch-particles" aria-hidden="true">'+['♡','✧','♥','·','♡','✧','♥','·'].map(v=>'<span>'+v+'</span>').join('')+'</div><div class="touch-names"><span data-touch-name="Mahmoud">● Mahmoud</span><span data-touch-name="Safy">● Safy</span></div><button class="touch-thumb" aria-label="Hold your thumb here"><span class="touch-finger touch-base">'+fingerprint+'</span><span class="touch-finger touch-warmth">'+fingerprint+'</span><span class="touch-finger touch-filling">'+fingerprint+'</span><span class="touch-heart" aria-hidden="true">♥</span></button><p class="touch-status" role="status"></p><p class="touch-ending">Feel my touch.<br>I’m here with you ♥</p></div>';
host.append(layer);const thumb=layer.querySelector('.touch-thumb'),status=layer.querySelector('.touch-status'),stage=layer.querySelector('.touch-stage');
const hugHold=document.createElement('span');hugHold.className='hug-hold';hugHold.setAttribute('aria-hidden','true');hugHold.textContent='♥';thumb.append(hugHold);
const ending=layer.querySelector('.touch-ending');stage.insertBefore(ending,stage.firstChild);
const hugScene=document.createElement('div');hugScene.className='hug-scene';hugScene.hidden=true;
let hugVideo=document.createElement('video');hugVideo.muted=true;hugVideo.playsInline=true;hugVideo.preload='auto';hugVideo.setAttribute('aria-hidden','true');hugScene.append(hugVideo);stage.insertBefore(hugScene,thumb);
let hugLoaded=false,momentKind='touch',lastMotion=0;let revealWanted=null,revealBusy=false,revealTimer=null,lastRevealAt=-Infinity,lastRevealSent=null,openedSceneId=null;let swipeHold=null,inviteBusy=false,lastInvite=0,sceneReady=true,sceneTimer=null;
const hugMedia={video:hugVideo,ready:false,requested:false};
const handsVideo=document.createElement('video');handsVideo.muted=true;handsVideo.playsInline=true;handsVideo.preload='auto';handsVideo.hidden=true;handsVideo.setAttribute('aria-hidden','true');hugScene.append(handsVideo);
const handsMedia={video:handsVideo,ready:false,requested:false};
function loadMedia(media,url){if(media.requested)return;media.requested=true;media.video.addEventListener('loadeddata',()=>{media.ready=true;if(hugVideo===media.video)hugLoaded=true;ready();if(current)paint();},{once:true});const failed=()=>{media.ready=false;if(hugVideo===media.video){hugLoaded=false;if(current)paint();}ready();};
 const play=source=>{media.video.addEventListener('error',()=>{if(source===url)return failed();media.video.addEventListener('error',failed,{once:true});media.video.src=url;media.video.load();},{once:true});media.video.src=source;media.video.load();};
 if(typeof caches==='undefined')play(url);else void motionSource(url).then(play);}
function loadHug(){loadMedia(hugMedia,HUG_MOTION);}
function loadHands(){loadMedia(handsMedia,HANDS_MOTION);}
function openScene(){clearTimeout(sceneTimer);sceneReady=momentKind==='touch';layer.classList.toggle('hug-entering',!sceneReady);thumb.setAttribute('aria-disabled',String(!sceneReady));if(sceneReady)return;sceneTimer=setTimeout(()=>{sceneReady=true;layer.classList.remove('hug-entering');thumb.setAttribute('aria-disabled','false');paint();if(held&&current&&!current.localPreview&&current.sharedOpened!==false)void post('hold',current.id,{quiet:true});},700);}
function setKind(kind){hugVideo.pause();momentKind=['hug','hands'].includes(kind)?kind:'touch';const media=momentKind==='hands'?handsMedia:hugMedia;hugVideo=media.video;hugLoaded=media.ready;hugMedia.video.hidden=momentKind!=='hug';handsVideo.hidden=momentKind!=='hands';layer.classList.toggle('shared-hug',momentKind!=='touch');layer.classList.toggle('shared-hands',momentKind==='hands');hugScene.hidden=momentKind==='touch';layer.setAttribute('aria-label',momentKind==='hands'?'Holding hands':momentKind==='hug'?'A shared hug':'A shared touch');ending.innerHTML=momentKind==='hands'?'Stay here with me.':momentKind==='hug'?'Right here, with you. ♥':'Feel my touch.<br>I’m here with you ♥';thumb.setAttribute('aria-label',momentKind==='hands'?'Take my hand':momentKind==='hug'?'Touch and hold to join the hug':'Hold your thumb here');hugHold.textContent=momentKind==='hands'?'♡':'♥';}
let hooks=null,who=null,current=null,pending=null,gesture=null,held=false,seq=0,revision=0,pulse=null,stale=null,frame=null,displayProgress=0,targetProgress=0,closedAt=0,suppressClickUntil=0;
let finishTimer=null,finishHideTimer=null,finishingId=null;
const dismissed=new Set();const client=crypto.randomUUID();let clientEpoch=0;let inChat=true,connected=true;
const blocked='button,a,input,textarea,select,summary,details,audio,video,.avatar,[data-profile-name]';
const visible=()=>connected&&inChat&&!!who&&!document.hidden&&document.hasFocus()&&!document.querySelector('#chat').hidden&&!document.querySelector('#app').hidden;
const available=()=>visible()&&!document.querySelector('dialog[open]')&&!window.OurBalloon?.busy();
const bottom=()=>timeline.scrollHeight-timeline.clientHeight-timeline.scrollTop<=5;
let readyFlight=null;
function ready(beacon=false){
 if(!who||!hooks)return;const active=visible();
 // Readiness is a heartbeat, not a queue: slow requests must not consume every
 // browser connection while the chat is trying to recover.
 if(!beacon&&readyFlight?.active===active&&readyFlight.hugReady===hugMedia.ready&&readyFlight.handsReady===handsMedia.ready)return;
 readyFlight?.controller.abort();readyFlight=null;
 const data={action:'ready',id:client,client,seq:++seq,active,hugReady:hugMedia.ready,handsReady:handsMedia.ready};
 if(beacon){void fetch('/api/shared-touch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}).catch(()=>{});return;}
 const controller=new AbortController(),flight={controller,active,hugReady:hugMedia.ready,handsReady:handsMedia.ready};readyFlight=flight;
 const timer=setTimeout(()=>controller.abort(),4000);
 void hooks.api('shared-touch',data,controller.signal).catch(()=>{}).finally(()=>{clearTimeout(timer);if(readyFlight===flight)readyFlight=null;});
}
setInterval(()=>{ready();if(current?.localPreview)void invite();},1000);
function fadeAway(){if(!current)return;release(true);layer.classList.add('touch-finishing');clearTimeout(finishHideTimer);finishHideTimer=setTimeout(()=>{current=null;pending=null;hide();},1400);}
function leave(){const id=current?.id||pending;if(id){dismissed.add(id);void post('close',id,{quiet:true,beacon:true});}if(current){current=null;pending=null;hide();}else end();ready(true);}
function say(value){if(status.textContent!==value)status.textContent=value;}
function motion(now){if(layer.hidden){frame=null;return;}const dt=lastMotion?Math.min(50,now-lastMotion):16;lastMotion=now;displayProgress+=(targetProgress-displayProgress)*(1-Math.exp(-dt/75));if(Math.abs(targetProgress-displayProgress)<.002)displayProgress=targetProgress;layer.style.setProperty('--fill',(displayProgress*100)+'%');layer.style.setProperty('--amount',String(Math.min(1,displayProgress*.75+(held?0.15:0))));
 if(momentKind!=='touch'){const p=Math.max(0,Math.min(1,displayProgress));layer.style.setProperty('--hug-progress',String(p));layer.style.setProperty('--hug-glow',`${Math.round(239+6*p)} ${Math.round(193-41*p)} ${Math.round(129+76*p)}`);}
 if(momentKind!=='touch'&&hugLoaded&&Number.isFinite(hugVideo.duration)){const both=current?.hands?.Mahmoud&&current?.hands?.Safy,wanted=Math.min(hugVideo.duration-.05,displayProgress*hugVideo.duration);if(current?.done){hugVideo.pause();if(Math.abs(hugVideo.currentTime-wanted)>.06)hugVideo.currentTime=wanted;}else if(both){hugVideo.playbackRate=momentKind==='hands'?1:hugVideo.duration/4;if(Math.abs(hugVideo.currentTime-wanted)>.28)hugVideo.currentTime=wanted;if(hugVideo.paused)void hugVideo.play().catch(()=>{});}else{hugVideo.pause();if(Math.abs(hugVideo.currentTime-wanted)>.025)hugVideo.currentTime=wanted;}}
 frame=requestAnimationFrame(motion);}
function reveal(){window.OurBalloon?.cancel();layer.hidden=false;if(!frame)frame=requestAnimationFrame(motion);}
function paint(){const m=current,h=m?.hands||{};layer.classList.toggle('touch-invited',momentKind!=='touch'&&!!m&&m.starter!==who);layer.classList.toggle('touch-holding',held);layer.classList.toggle('touch-done',!!m?.done);layer.classList.toggle('touch-both',!!h.Mahmoud&&!!h.Safy);layer.classList.toggle('touch-safy',!!h.Safy&&!h.Mahmoud);layer.style.setProperty('--single',h.Mahmoud||h.Safy||held?'.7':'0');for(const n of ['Mahmoud','Safy'])layer.querySelector('[data-touch-name="'+n+'"]').classList.toggle('on',n===who?held:!!h[n]);targetProgress=m?.done?1:m?.progress||0;if(momentKind==='hands'){ending.textContent=m?.done?'Stay here with me.':m?.starter===who?'Reach for '+(who==='Mahmoud'?'Safy':'Mahmoud')+'.':(m?.starter||'Your partner')+' wants to hold your hand';say(!hugLoaded?'Getting your hands ready…':m?.done?'Tap the heart to let go gently':h.Mahmoud&&h.Safy?'Stay here with me…':held?'Waiting for '+(who==='Mahmoud'?'Safy':'Mahmoud')+'…':'Tap to take their hand');}else if(momentKind==='hug'){ending.textContent=m?.done?'Right here, with you. ♥':m?.starter===who?'Reach for '+(who==='Mahmoud'?'Safy':'Mahmoud')+'.':(m?.starter||'Your partner')+' wants to hold you';say(!hugLoaded?'Getting your hug ready…':m?.done?'Mahmoud & Safy':h.Mahmoud&&h.Safy?'Stay with me…':held?'Waiting for '+(who==='Mahmoud'?'Safy':'Mahmoud')+'…':'Touch and hold to join');}else say(m?.done?'Mahmoud & Safy':h.Mahmoud&&h.Safy?'Stay with me…':h.Safy?'Safy is here.':h.Mahmoud?'Mahmoud is here.':'Place your thumb here');}
function hide(){chooser.hidden=true;clearTimeout(revealTimer);revealWanted=null;lastRevealSent=null;openedSceneId=null;clearTimeout(sceneTimer);sceneReady=true;layer.classList.remove('hug-entering');held=false;clearInterval(pulse);pulse=null;clearTimeout(stale);swipeHold=null;hugVideo.pause();lastMotion=0;clearTimeout(finishTimer);clearTimeout(finishHideTimer);finishTimer=finishHideTimer=null;finishingId=null;layer.classList.remove('touch-finishing');gesture=null;layer.hidden=true;layer.classList.remove('touch-open','touch-preview','touch-done','touch-both');layer.style.opacity='';stage.style.transform='';targetProgress=displayProgress=0;cancelAnimationFrame(frame);frame=null;}
async function post(action,id=current?.id||pending,{quiet=false,beacon=false}={}){if(!id||!who)return;const data={action,id,client,seq:++seq,...(action==='start'?{kind:momentKind}:{})};if(beacon){void fetch('/api/shared-touch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}).catch(()=>{});return;}const epoch=clientEpoch;try{const response=await hooks.api('shared-touch',data);if(epoch!==clientEpoch)return;if(['hold','release'].includes(action)&&response&&Object.hasOwn(response,'moment'))receive(response.moment);return response;}catch(e){if(epoch!==clientEpoch)return;if(action==='hold'||action==='start'){held=false;clearInterval(pulse);if(current)current={...current,hands:{},progress:0};paint();say('Connection lost. Lift your thumb and try again.');}if(action==='start'){pending=null;current=null;hide();}if(!quiet)hooks.error?.(e);}}
function release(beacon=false){if(!held)return;held=false;swipeHold=null;clearInterval(pulse);pulse=null;if(!current?.localPreview)void post('release',undefined,{quiet:true,beacon});paint();}
function dismissWaiting(beacon=false){const id=current?.id||pending;if(!id)return;dismissed.add(id);pending=null;void post('close',id,{quiet:true,beacon});layer.classList.add('touch-finishing');clearTimeout(finishHideTimer);finishHideTimer=setTimeout(()=>{current=null;hide();closedAt=performance.now();},1400);}
function cancel(beacon=false){const id=current?.id||pending;if(id){dismissed.add(id);if(dismissed.size>30)dismissed.delete(dismissed.values().next().value);}release(beacon);current=null;pending=null;hide();closedAt=performance.now();if(id)void post('close',id,{quiet:true,beacon});}
function finishMoment(){const m=current;if(!m||held||m.hands?.Mahmoud||m.hands?.Safy||m.releaseAt==null){clearTimeout(finishTimer);clearTimeout(finishHideTimer);finishTimer=finishHideTimer=null;finishingId=null;layer.classList.remove('touch-finishing');return;}if(finishingId===m.id)return;const id=m.id;finishingId=id;const elapsed=Math.max(0,(m.serverNow??m.releaseAt)-m.releaseAt);finishTimer=setTimeout(()=>{if(current?.id!==id||held||current.hands?.Mahmoud||current.hands?.Safy)return;layer.classList.add('touch-finishing');finishHideTimer=setTimeout(()=>{if(current?.id===id)cancel();},1400);},Math.max(0,(m.done?1000:0)-elapsed));}
function applyReveal(){
 if(momentKind==='touch'||!current)return;const amount=current.reveal??1;
 if(amount<1){clearTimeout(sceneTimer);sceneReady=false;layer.classList.add('hug-entering','touch-preview');layer.classList.remove('touch-open');thumb.setAttribute('aria-disabled','true');layer.style.opacity=String(amount);stage.style.transform=`translateY(${32*(1-amount)}px) scale(${.85+.15*amount})`;}
 else {layer.classList.remove('touch-preview');layer.classList.add('touch-open');layer.style.opacity='';stage.style.transform='';if(openedSceneId!==current.id){openedSceneId=current.id;openScene();}}
}
async function flushReveal(){
 clearTimeout(revealTimer);if(revealBusy||!current||current.localPreview||momentKind==='touch'||current.starter!==who||revealWanted===null||lastRevealSent===revealWanted)return;
 const delay=100-(performance.now()-lastRevealAt);if(delay>0){revealTimer=setTimeout(flushReveal,delay);return;}
 const id=current.id,value=revealWanted,epoch=clientEpoch;revealBusy=true;lastRevealAt=performance.now();
 try{const r=await hooks.api('shared-touch',{action:'reveal',id,client,seq:++seq,reveal:value});if(epoch===clientEpoch&&current?.id===id){lastRevealSent=value;if(r&&Object.hasOwn(r,'moment'))receive(r.moment);}}
 catch{if(current?.id===id)lastRevealAt=performance.now()+300;}
 finally{revealBusy=false;if(current?.id===id&&lastRevealSent!==revealWanted)revealTimer=setTimeout(flushReveal,100);}
}
function receive(m){if(!m&&current?.localPreview)return;if(m&&current?.id===m.id&&Number.isFinite(m.serverNow)&&m.serverNow<(current.serverNow||0))return;if(m?.audience&&!m.audience.includes(client))return;if(m?.localOnly)return;if(m&&dismissed.has(m.id))return;if(!m&&!current)return;revision++;clearTimeout(stale);if(!m){if(!layer.classList.contains('touch-finishing'))fadeAway();return;}if(!available()){dismissed.add(m.id);return;}
 const wasLocal=!!current?.localPreview,joining=held&&wasLocal,newScene=current?.id!==m.id;
 if(newScene){if(!joining)release();setKind(m.kind);pending=null;reveal();}
 const sharedOpened=(m.reveal??1)===1;
 if(m.kind!=='touch'&&m.starter===who&&revealWanted!==null)m={...m,reveal:revealWanted};
 current={...m,sharedOpened};pending=null;
 if(momentKind!=='touch'){applyReveal();if(wasLocal)void flushReveal();}
 else if(newScene){openScene();requestAnimationFrame(()=>{layer.classList.remove('touch-preview');layer.classList.add('touch-open');layer.style.opacity='';stage.style.transform='';});}
 if(joining&&sceneReady&&sharedOpened)void post('hold',m.id,{quiet:true});finishMoment();paint();stale=setTimeout(()=>{if(current){release();current={...current,hands:{}};paint();say('Waiting for connection…');}},2200);
}
async function invite(){
 if(inviteBusy||!current?.localPreview||(momentKind!=='touch'&&!hugLoaded)||performance.now()-lastInvite<900)return;
 const id=current.id,epoch=clientEpoch;inviteBusy=true;lastInvite=performance.now();
 try{const r=await hooks.api('shared-touch',{action:'start',kind:momentKind,id,client,seq:++seq,...(momentKind!=='touch'?{reveal:current.reveal??1}:{})});
  if(epoch!==clientEpoch)return;
  if(current?.id!==id||dismissed.has(id)){if(r?.moment?.id===id)void post('close',id,{quiet:true});return;}
  if(r?.moment)receive(r.moment);
 }catch(e){if(epoch===clientEpoch&&current?.id===id&&held){say(e.status===409||/both need|getting ready/.test(e.message)?'Waiting for '+(who==='Mahmoud'?'Safy':'Mahmoud')+'…':'Connecting… Keep holding.');}}
 finally{inviteBusy=false;}
}
function commit(){if(!gesture||!available())return;const g=gesture;gesture=null;swipeHold=null;
 if(g.kind==='hug'){current.reveal=1;revealWanted=1;applyReveal();paint();void invite();void flushReveal();return;}
 pending=crypto.randomUUID();setKind(g.kind);current={id:pending,kind:g.kind,starter:who,localPreview:true,progress:0,done:false,hands:{}};reveal();layer.classList.remove('touch-preview');layer.classList.add('touch-open');layer.style.opacity='';stage.style.transform='';lastInvite=-Infinity;openScene();paint();void invite();}
const chooser=document.createElement('div');chooser.className='moment-chooser';chooser.hidden=true;chooser.setAttribute('role','group');chooser.setAttribute('aria-label','Choose a shared moment');
const choices=['hug','hands'].map((kind)=>{const b=document.createElement('button');b.type='button';b.textContent=kind==='hug'?'♥ Hug':'♡ Hold Hands';b.setAttribute('aria-label',kind==='hug'?'Share a hug':'Hold hands');b.onclick=()=>selectMoment(kind);chooser.append(b);return b;});host.append(chooser);
function selectMoment(kind){if(!available())return;gesture=null;chooser.hidden=true;setKind(kind);if(kind==='hands')loadHands();else loadHug();pending=crypto.randomUUID();current={id:pending,kind,starter:who,localPreview:true,reveal:1,progress:0,done:false,hands:{}};revealWanted=1;lastRevealSent=null;lastRevealAt=-Infinity;lastInvite=-Infinity;reveal();applyReveal();paint();void invite();}
function pickAt(x,y){let selected=null;choices.forEach((b,i)=>{const r=b.getBoundingClientRect();const on=x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;b.classList.toggle('is-selected',on);b.setAttribute('aria-pressed',String(on));if(on)selected=i===0?'hug':'hands';});return selected;}
function start(x,y,id,target,source='touch'){
 if(current||pending||gesture||!available()||performance.now()-closedAt<450)return;
 const r=timeline.getBoundingClientRect();if(x<r.left||x>r.right||y<r.top||y>=r.bottom)return;
 // The fingerprint strip spans the entire left edge, independently of chat scroll position.
 const side=x<=r.left+28;
 const last=[...timeline.querySelectorAll('#feed .message')].at(-1);
 const edge=last?Math.max(r.top,(last.querySelector('.bubble')||last).getBoundingClientRect().top):r.bottom-90;
 const bottomZone=bottom()&&y>=edge;
 if(!side&&(!bottomZone||target.closest(blocked)))return;
 gesture={kind:null,side,bottomZone,x,y,id,source,rect:r,at:performance.now(),claimed:false};
}
function move(x,y){const g=gesture;if(!g)return false;const dx=x-g.x,dy=g.y-y;
 if(!available()){end(true);return false;}
 if(!g.kind){if(Math.max(Math.abs(dx),Math.abs(dy))<4)return false;if(Math.abs(dx)>Math.abs(dy)*1.15&&g.side&&dx>0)g.kind='touch';else if(Math.abs(dy)>Math.abs(dx)*1.15&&g.bottomZone&&dy>0)g.kind='choice';else{if(Math.max(Math.abs(dx),Math.abs(dy))>18&&(dx<0||dy<0))end(true);return false;}g.distance=Math.max(60,Math.min(90,g.rect.width*.22));}
 if(g.kind==='choice'){if(dy< -12){end(true);return false;}g.claimed=true;window.OurComfort?.cancelMessageHold();window.OurBalloon?.cancel();chooser.hidden=false;const bounds=host.getBoundingClientRect();chooser.style.top=Math.max(8,Math.min(bounds.height-80,g.y-bounds.top-116))+'px';g.selected=pickAt(x,y);suppressClickUntil=performance.now()+500;return true;}
 if(!g.claimed){if(Math.abs(dy)>Math.max(16,Math.abs(dx)*1.3)||dx< -12){end(true);return false;}if(dx<4||dx<Math.abs(dy)*1.15)return false;g.claimed=true;setKind('touch');window.OurComfort?.cancelMessageHold();window.OurBalloon?.cancel();reveal();layer.classList.add('touch-preview');}
 suppressClickUntil=performance.now()+500;const amount=Math.max(0,Math.min(1,dx/g.distance));layer.style.opacity=String(amount);stage.style.transform=`translateX(${32*(1-amount)}px) scale(${.85+.15*amount})`;if(amount>=1)commit();return true;
}
function end(cancelled=false){if(!gesture)return;const g=gesture;gesture=null;chooser.hidden=true;if(!cancelled&&g.kind==='choice'&&g.selected){selectMoment(g.selected);return;}hide();}
timeline.addEventListener('touchstart',e=>{if(e.touches.length!==1){end(true);return;}const t=e.touches[0];start(t.clientX,t.clientY,t.identifier,e.target);},{passive:true});
window.addEventListener('touchmove',e=>{if(!gesture)return;if(e.touches.length!==1){end(true);return;}const t=[...e.touches].find(t=>t.identifier===gesture.id);if(t&&move(t.clientX,t.clientY)){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}},{capture:true,passive:false});
function touchEnd(e){if(swipeHold?.source==='touch'&&(!e.changedTouches||[...e.changedTouches].some(t=>t.identifier===swipeHold.id)))release();end(e.type==='touchcancel');}
window.addEventListener('touchend',touchEnd,{capture:true,passive:true});window.addEventListener('touchcancel',()=>{release();end(true);},{capture:true,passive:true});
timeline.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0)start(e.clientX,e.clientY,e.pointerId,e.target,'mouse');});window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&move(e.clientX,e.clientY))e.preventDefault();});window.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')end(true);});window.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'){if(swipeHold?.source==='mouse')release();end();}});
function press(){if(!current||!available()||held||(momentKind!=='touch'&&!hugLoaded)||(!sceneReady&&!swipeHold))return;held=true;finishMoment();const send=()=>{if(!visible()){release(true);return;}if(current?.localPreview)void invite();else if(sceneReady&&current?.sharedOpened!==false)void post('hold',undefined,{quiet:true});};send();pulse=setInterval(send,400);paint();if(current?.localPreview)say(momentKind!=='touch'&&!hugLoaded?'Getting your hug ready… Keep holding.':'Waiting for '+(who==='Mahmoud'?'Safy':'Mahmoud')+'…');}
thumb.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();thumb.setPointerCapture(e.pointerId);if(momentKind==='hands'&&held){release();dismissWaiting();return;}press();});for(const type of ['pointerup','pointercancel','lostpointercapture'])thumb.addEventListener(type,()=>{if(momentKind!=='hands')release();});thumb.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(e.repeat)return;if(momentKind==='hands'&&held){release();dismissWaiting();}else press();}});thumb.addEventListener('keyup',()=>{if(momentKind!=='hands')release();});thumb.addEventListener('blur',()=>{if(momentKind!=='hands')release();});layer.querySelector('.touch-close').onclick=()=>cancel();
layer.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(gesture)end(true);else if(!layer.hidden)cancel();}});document.addEventListener('visibilitychange',()=>{if(document.hidden){leave();}else ready();});window.addEventListener('blur',()=>leave());window.addEventListener('focus',()=>ready());window.addEventListener('pagehide',()=>leave());window.addEventListener('offline',()=>{leave();if(current){current={...current,hands:{},progress:0};paint();say('Waiting for connection…');}});
host.addEventListener('click',e=>{if(performance.now()-closedAt<450||performance.now()<suppressClickUntil){e.preventDefault();e.stopPropagation();}},true);
window.OurTouch={init(h){hooks=h;},sync(s){if(who!==s.who){this.reset();who=s.who;loadHug();loadHands();ready();}if(s.sharedTouch&&!current&&!pending&&visible())receive(s.sharedTouch);},receive,reset(){readyFlight?.controller.abort();readyFlight=null;release(true);clientEpoch++;who=null;current=null;pending=null;clearTimeout(stale);clearInterval(pulse);hide();},tab(next){inChat=next==='chat';if(!inChat)leave();queueMicrotask(()=>ready());},connection(ok){connected=!!ok;ready();if(!ok){release(true);if(current){current=null;pending=null;hide();}}},ownsGesture(){return !!gesture?.claimed||performance.now()<suppressClickUntil;},busy(){return !!current||!!pending||!!gesture?.claimed;}};
})();

