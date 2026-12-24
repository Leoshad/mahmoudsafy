import {randomUUID} from 'node:crypto';
import {check,names} from './domain.mjs';
// Forever: a private question from Mahmoud to Safy. Until he places it, Safy's snapshot carries nothing about it.
// What she opens, reads or holds stays on her own phone: it is never sent here, so it can never be shown to him.
export const AGREEMENT={date:'1 August 2026',ask:'shhr 12 elgai hn7dd w2taha emta hagy at2dmlk blzbt',reply:'Etf2na'};
const other=n=>names.find(x=>x!==n);
const empty=()=>({id:randomUUID(),rev:0,by:null,placed:false,note:'',need:'',step:'',felt:false,ans:false,answeredAt:null,back:false,day:'',dayBy:null,dayOk:false,cards:[]});
const clean=(v,max)=>{check(typeof v==='string','Write something first.');const t=v.trim();check(t,'Write something first.');check(t.length<=max,'Please make it a little shorter.');return t;};
export function validDay(v,now=Date.now()){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const t=Date.parse(v);
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v&& t>=now-86400000*1.6&&t<=now+86400000*1830;
}
export function foreverSnapshot(s,who){
 check(names.includes(who),'Not allowed.',403);const f=s.forever;
 if(who==='Safy'&&!f?.placed)return null;
 const v=f??empty(),out={id:f?v.id:null,rev:v.rev,by:v.by,placed:v.placed,need:v.need,step:v.step,felt:v.felt,ans:v.ans,back:v.back,day:v.day,dayBy:v.dayBy,dayOk:v.dayOk,cards:v.cards,agreement:AGREEMENT};
 // The letter opens for her only after her answer.
 if(who==='Mahmoud'||v.ans)out.note=v.note;
 return out;
}
export function foreverChange(store,s,who,type,d={},now=Date.now()){
 check(names.includes(who),'Not allowed.',403);
 const mine=n=>check(who===n,'Not found.',404);
 if(who==='Safy')check(s.forever?.placed,'Not found.',404);
 const f=s.forever??=empty();
 const card=(id,text)=>{store.message({id,author:'Together',text,status:'sent'});f.cards.push(id);};
 const drop=()=>{for(const id of f.cards)store.db.prepare('DELETE FROM messages WHERE id=?').run(id);f.cards=[];};
 switch(type){
  case 'forever.place':mine('Mahmoud');check(!f.ans,'She already answered.',409);f.note=clean(d.note,600);
   // Rewording the letter is not news for her: nothing on her side changes.
   if(f.placed){s.version++;return {ok:true};}Object.assign(f,{placed:true,need:'',step:'',felt:false,back:false});break;
  case 'forever.withdraw':mine('Mahmoud');check(!f.ans,'She already answered.',409);Object.assign(f,{placed:false,need:'',step:'',felt:false,back:false});break;
  case 'forever.need':mine('Safy');check(!f.ans,'You already answered.',409);Object.assign(f,{need:clean(d.text,400),step:'',felt:false,back:false});break;
  case 'forever.step':mine('Mahmoud');check(f.placed&&f.need&&!f.ans&&!f.felt,'There is nothing to answer right now.',409);check(d.need===f.need,'She changed her words. Read them again.',409);f.step=clean(d.text,400);break;
  case 'forever.felt':mine('Safy');check(f.need&&f.step&&!f.ans,'There is nothing to confirm right now.',409);f.felt=true;break;
  case 'forever.yes':mine('Safy');check(!f.ans,'You already answered.',409);Object.assign(f,{ans:true,answeredAt:new Date(now).toISOString(),need:'',step:'',felt:false,back:false,day:'',dayBy:null,dayOk:false});card('forever-yes:'+randomUUID(),'Let’s make it real');break;
  case 'forever.back':mine('Safy');check(f.ans,'There is nothing to take back.',409);drop();Object.assign(f,{ans:false,answeredAt:null,back:true,day:'',dayBy:null,dayOk:false});break;
  case 'forever.day':check(f.ans&&!f.dayOk,'The day is already set.',409);check(validDay(d.day,now),'Choose a day from today on.');Object.assign(f,{day:d.day,dayBy:who});break;
  case 'forever.day.yes':check(f.ans&&f.day&&!f.dayOk&&f.dayBy===other(who),'There is no day to confirm.',409);check(d.day===f.day,'The day changed. Look at it again.',409);f.dayOk=true;card('forever-day:'+randomUUID(),'Our day to talk\n'+f.day);break;
  case 'forever.day.no':check(f.ans&&f.day&&!f.dayOk&&f.dayBy===other(who),'There is no day to change.',409);Object.assign(f,{day:'',dayBy:null});break;
  default:check(false,'Unknown Forever action.');
 }
 f.rev++;f.by=who;s.version++;return {ok:true};
}
// Discreet wording: a lock screen never shows what was said.
export function foreverEvents(before,after,add){
 const f=after.forever,o=before.forever;if(!f?.placed)return;const same=o?.id===f.id,key=k=>'forever:'+f.id+':'+k+':'+f.rev,target={tab:'forever'};
 if(f.ans&&!(same&&o.ans))return add(key('yes'),'Mahmoud','Safy left something for you in Forever ♥',target,'invitation');
 if(!same||o.rev===f.rev)return;
 if(!f.ans){
  if(f.need&&f.need!==o.need)add(key('need'),'Mahmoud','Safy wrote to you in Forever.',target,'invitation');
  if(f.step&&f.step!==o.step)add(key('step'),'Safy','Mahmoud answered you in Forever.',target,'invitation');
  if(f.felt&&!o.felt)add(key('felt'),'Mahmoud','Safy left something for you in Forever ♥',target,'invitation');
  return;
 }
 if(f.day&&!f.dayOk&&(f.day!==o.day||f.dayBy!==o.dayBy))add(key('day'),other(f.dayBy),f.dayBy+' picked a day in Forever.',target,'invitation');
 if(f.dayOk&&!o.dayOk)add(key('dayok'),f.dayBy,'Your day is set ♥',target,'invitation');
}
