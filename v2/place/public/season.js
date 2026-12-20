'use strict';
// Holiday dress for Our Place. Only decorations are added; nothing in the app changes.
// Christmas until the end of 7 Jan 2027, Safy's birthday all of 8 Jan 2027 (both in Egypt time), then back to normal.
(()=>{
const ZONE='Africa/Cairo',BIRTHDAY='2027-01-08';
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function egyptDay(){try{return new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}catch{return '';}}
function current(){
 const preview=new URLSearchParams(location.search).get('season-preview');
 if(preview==='xmas'||preview==='bday')return preview;
 const d=egyptDay();if(!d)return null;
 if(d<BIRTHDAY)return 'xmas';
 if(d===BIRTHDAY)return 'bday';
 return null;
}
const SVG='http://www.w3.org/2000/svg';
const HAT='<path d="M9 40C12 22 22 8 38 6c8-1 14 3 16 9l-6 3c-4-4-8-4-10-2 6 6 12 14 13 24Z" fill="#c8323a"/><path d="M38 16c6 6 12 14 13 24" stroke="#9e222a" stroke-width="2" fill="none"/><circle cx="53" cy="17" r="5.5" fill="#fff"/><rect x="4" y="37" width="52" height="11" rx="5.5" fill="#fff"/><rect x="4" y="44" width="52" height="4" rx="2" fill="#e6e0e4"/>';
const CROWN='<path d="M3 27 5 8l9 9 8-14 8 14 9-9 2 19Z" fill="#f0c987" stroke="#c9963f" stroke-width="1.5" stroke-linejoin="round"/><rect x="3" y="24" width="38" height="5" rx="2" fill="#e0b062"/><circle cx="22" cy="3.5" r="2.6" fill="#f3a6c6"/><circle cx="5" cy="8" r="2.2" fill="#b9a6f3"/><circle cx="39" cy="8" r="2.2" fill="#b9a6f3"/>';
const HOLLY='<path d="M30 20C20 6 8 10 4 4c2 10 10 18 26 16Z" fill="#2f7a4b"/><path d="M30 20C40 6 52 10 56 4c-2 10-10 18-26 16Z" fill="#256b40"/><path d="M30 20C22 12 12 13 8 9M30 20c8-8 18-7 22-11" stroke="#1d4f32" stroke-width="1" fill="none"/><circle cx="27" cy="22" r="4" fill="#d23c3c"/><circle cx="33" cy="22" r="4" fill="#b82e33"/><circle cx="30" cy="27" r="4" fill="#e04848"/><circle cx="26" cy="21" r="1.1" fill="#fff8"/><circle cx="29" cy="26" r="1.1" fill="#fff8"/>';
const CAKE='<path class="flame" d="M12 1.2c1.6 1.7 2.1 2.9 1.4 3.9-.5.8-2.3.8-2.8 0-.7-1 0-2.3 1.4-3.9Z" fill="#f6c86b"/><rect x="11.2" y="5.6" width="1.6" height="3.6" rx=".6" fill="#f3a6c6"/><path d="M6.5 13.2V10.8c0-.6.5-1.1 1.1-1.1h8.8c.6 0 1.1.5 1.1 1.1v2.4" fill="#f3a6c62e" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M3.6 20.2v-5.9c0-.6.5-1.1 1.1-1.1h14.6c.6 0 1.1.5 1.1 1.1v5.9" fill="#f3a6c62e" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M3.6 16.4c1.4 1.2 2.8 1.2 4.2 0s2.8-1.2 4.2 0 2.8 1.2 4.2 0 2.8-1.2 4.2 0" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/><path d="M1.8 20.6h20.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';
function svg(viewBox,inner,cls){const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox',viewBox);s.setAttribute('aria-hidden','true');if(cls)s.setAttribute('class',cls);s.innerHTML=inner;return s;}
let active=null,headerSnow=null;

function heartWrap(make){
 const heart=document.querySelector('#our-place-trial .brand .brand-heart');if(!heart)return null;
 let wrap=heart.parentElement.classList.contains('season-heart')?heart.parentElement:null;
 if(!wrap&&make){wrap=document.createElement('span');wrap.className='season-heart';heart.before(wrap);wrap.append(heart);}
 return wrap;
}
function clear(){
 const root=document.getElementById('our-place-trial');if(!root)return;
 root.classList.remove('season-xmas','season-bday');
 root.querySelectorAll('.season-lights,.season-header-snow,.season-holly,.season-wish,.season-hat,.season-crown').forEach(e=>e.remove());
 root.querySelector('.brand')?.classList.remove('season-has-wish');
 const wrap=heartWrap(false);if(wrap){wrap.before(wrap.firstElementChild);wrap.remove();}
 headerSnow?.stop();headerSnow=null;
}
function apply(kind){
 if(kind===active)return;clear();active=kind;if(!kind)return;
 const root=document.getElementById('our-place-trial'),header=root?.querySelector(':scope>header'),brand=root?.querySelector('.brand'),chat=document.getElementById('chat');
 if(!root||!header||!brand)return;
 root.classList.add('season-'+kind);
 const wrap=heartWrap(true);
 if(kind==='xmas'){
  wrap?.append(svg('0 0 60 50',HAT,'season-hat'));
  const lights=document.createElement('div');lights.className='season-lights';lights.setAttribute('aria-hidden','true');
  const cols=['#ff4d4d','#ffd34d','#4dd2ff','#6cff7a','#ff7ad9'];let s='<path d="M0 3 ';for(let x=0;x<1200;x+=40)s+=`Q${x+20} 13 ${x+40} 3 `;s+='" stroke="#3b4a40" stroke-width="1.3" fill="none"/>';
  for(let i=0,x=20;x<1200;x+=40,i++){const c=cols[i%5];s+=`<g class="bulb" style="color:${c};animation-delay:${(i%4)*.4}s"><rect x="${x-1.6}" y="7" width="3.2" height="2.6" rx=".6" fill="#5a5a5a"/><ellipse cx="${x}" cy="12.6" rx="2.9" ry="3.8" fill="${c}"/></g>`;}
  lights.append(svg('0 0 1200 16',s));lights.firstChild.setAttribute('preserveAspectRatio','xMinYMin slice');header.append(lights);
  if(chat)chat.append(svg('0 0 60 40',HOLLY,'season-holly'));
  if(!reduce())headerSnow=snowIn(header);
 }else{
  wrap?.append(svg('0 0 44 30',CROWN,'season-crown'));
  brand.classList.add('season-has-wish');
  const wish=document.createElement('div');wish.className='season-wish';wish.textContent='HAPPY BIRTHDAY BABYGIRL';wish.append(svg('0 0 24 22',CAKE));brand.append(wish);
 }
}

// gentle snow kept inside the header
function snowIn(header){
 const c=document.createElement('canvas');c.className='season-header-snow';c.setAttribute('aria-hidden','true');header.append(c);
 const ctx=c.getContext('2d');let flakes=[],raf=0,last=0,w=0,h=0;
 const size=()=>{const dpr=Math.min(2,devicePixelRatio||1);w=header.clientWidth;h=header.clientHeight;c.width=w*dpr;c.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);flakes=Array.from({length:Math.round(w/36)},()=>({x:Math.random()*w,y:Math.random()*h,r:.7+Math.random()*1.1,v:7+Math.random()*9,d:Math.random()*6}));};
 const tick=t=>{const dt=Math.min(.05,(t-(last||t))/1000);last=t;ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';for(const f of flakes){f.y+=f.v*dt;f.x+=Math.sin(t/1500+f.d)*.12;if(f.y>h+2){f.y=-2;f.x=Math.random()*w;}ctx.globalAlpha=.5*Math.max(0,Math.min(1,(h-f.y)/10));ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,7);ctx.fill();}raf=requestAnimationFrame(tick);};
 const run=()=>{cancelAnimationFrame(raf);last=0;if(!document.hidden)raf=requestAnimationFrame(tick);};
 const ro=window.ResizeObserver?new ResizeObserver(size):null;ro?.observe(header);size();run();
 document.addEventListener('visibilitychange',run);
 return {stop(){cancelAnimationFrame(raf);ro?.disconnect();document.removeEventListener('visibilitychange',run);c.remove();}};
}

// a short shower over the whole screen: snow at Christmas, confetti on the birthday
let burstCanvas=null;
function burst(){
 if(!active||reduce()||document.hidden)return;
 const wrap=heartWrap(false);if(wrap){wrap.classList.remove('pop');void wrap.offsetWidth;wrap.classList.add('pop');}
 burstCanvas?.remove();
 const c=document.createElement('canvas');c.className='season-burst';c.setAttribute('aria-hidden','true');document.body.append(c);burstCanvas=c;
 const dpr=Math.min(2,devicePixelRatio||1),W=innerWidth,H=innerHeight;c.width=W*dpr;c.height=H*dpr;const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
 const kind=active,n=W<500?46:70,colors=['#f3a6c6','#f0c987','#b9a6f3','#8fe3c8','#ffffff'];
 const P=Array.from({length:n},(_,i)=>kind==='xmas'
  ?{x:Math.random()*W,y:-(Math.random()*.45)*H-6,r:1+Math.random()*2.1,v:200+Math.random()*110,d:Math.random()*6}
  :{x:Math.random()*W,y:-(Math.random()*.45)*H-10,w:4+Math.random()*4,h:7+Math.random()*5,v:250+Math.random()*130,a:Math.random()*6,s:(Math.random()-.5)*.6,c:colors[i%5]});
 let last=0;
 const tick=t=>{if(c!==burstCanvas)return;const dt=Math.min(.05,(t-(last||t))/1000);last=t;ctx.clearRect(0,0,W,H);let alive=0;
  for(const p of P){if(p.y>H+12)continue;alive++;p.y+=p.v*dt;
   if(kind==='xmas'){p.x+=Math.sin(t/1400+p.d)*.35;ctx.globalAlpha=.85;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();}
   else{p.a+=p.s*dt*8;p.x+=Math.sin(p.a)*.6;ctx.globalAlpha=.9;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.fillStyle=p.c;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.max(.25,Math.abs(Math.cos(p.a))));ctx.restore();}}
  if(alive)requestAnimationFrame(tick);else{c.remove();if(burstCanvas===c)burstCanvas=null;}};
 requestAnimationFrame(tick);
}
// The automatic shower plays at most three times a day on each phone (Egypt time):
// the first open from 6 am, from 12 noon and from 6 pm. Any other time only a tap on the heart starts it.
function egyptParts(){try{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return {day:`${p.year}-${p.month}-${p.day}`,hour:+p.hour};}catch{return null;}}
function slotKey(){const t=egyptParts();if(!t)return null;
 if(t.hour>=18)return t.day+'-night';if(t.hour>=12)return t.day+'-noon';if(t.hour>=6)return t.day+'-morning';
 const y=new Date(Date.parse(t.day+'T12:00:00Z')-864e5).toISOString().slice(0,10);return y+'-night';}
const SEEN='ourPlaceSeasonShower';
function scheduled(){
 if(!active||document.hidden)return;const key=slotKey();if(!key)return;
 let last='';try{last=localStorage.getItem(SEEN)||'';}catch{}
 if(last===key)return;try{localStorage.setItem(SEEN,key);}catch{}
 const id='season-open-'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 if(window.OurHeartRain)window.OurHeartRain.receive({id});else burst();
}

window.OurSeason={burst,get active(){return active;}};
let ready=false;
function start(){apply(current());setInterval(()=>{apply(current());if(ready)scheduled();},30000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.addEventListener('our-place-ready',()=>{ready=true;setTimeout(scheduled,250);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;apply(current());if(ready)setTimeout(scheduled,300);});
})();
