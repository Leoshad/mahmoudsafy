import {participantsOf} from './activity-participants.mjs';
import {foreverEvents} from './forever.mjs';
const people=['Mahmoud','Safy'];
const other=n=>people.find(p=>p!==n);
// Only event metadata reaches notifications. Never include chat text, cards or secret words.
export function attentionEvents(before,after,actor){
 const out=[],add=(key,to,body,target,kind='activity',quiet=false)=>{if(people.includes(to)&&to!==actor)out.push({key,to,body,target,kind,quiet});};
 const both=(key,body,target)=>people.forEach(n=>add(key+':'+n,n,body,target));
 for(const a of after.activities??[]){const old=before.activities?.find(x=>x.id===a.id),target={tab:'chat',activity:a.id};
  if(!old&&a.status==='active')for(const person of participantsOf(a))add('quiz:'+a.id+':'+person,person,(a.host||a.owner)+' started a round for you.',target);
  if(old&&old.status==='active'&&a.status!=='active')both('quiz-end:'+a.id,'Your round has ended.',target);
  for(const f of a.feedback??[])if(f.final&&f.status==='sent'&&!old?.feedback?.some(x=>x.id===f.id&&x.status==='sent'))for(const person of participantsOf(a))add('reaction:'+f.id+':'+person,person,'Echo’s round summary is ready.',target,'echo');
 }
 for(const game of ['ocho','domino','billiards']){const g=after[game]?.shared,old=before[game]?.shared;if(!g)continue;const target={tab:'together',game};const title={ocho:'Ocho',domino:'Dominoes',billiards:'Billiards'}[game];
  if(g.id!==old?.id&&g.status==='waiting')add(game+':invite:'+g.id,other(g.owner),g.owner+' invited you to '+title+'.',target);
  if(old?.id===g.id&&old.status==='waiting'&&g.status==='active')add(game+':accepted:'+g.id,g.owner,'Your '+title+' invitation was accepted.',target);
  if(g.status==='active'&&!g.paused&&!g.pausedBy?.length&&(old?.turn!==g.turn||old?.status!=='active'||old?.paused||old?.pausedBy?.length))add(game+':turn:'+g.id+':'+g.revision,g.turn,'It’s your turn in '+title+'.',target);
  if(g.status==='complete'&&old?.status!=='complete')both(game+':result:'+g.id,title+' match result is ready.',target);
 }
 {const target={tab:'together',game:'word'};
  const c=after.word?.challenge,oc=before.word?.challenge;
  if(c){if(c.id!==oc?.id&&c.status==='waiting')add('word:challenge:'+c.id,other(c.owner),c.owner+' sent you an Our Word challenge.',target,'invitation');
   if(oc?.id===c.id&&oc.status==='waiting'&&c.status==='active')add('word:accepted:'+c.id,c.owner,other(c.owner)+' wrote a word for you. Your challenge has started.',target);
   if(oc?.id===c.id&&c.status==='active')for(const n of people)if(c.players?.[n]?.startedAt&&!oc.players?.[n]?.startedAt&&!c.players?.[n]?.finishedAt)add('word:started:'+c.id+':'+n,other(n),n+' started solving your word 👀',target);
   if(oc?.id===c.id&&c.status==='active')for(const n of people)if(c.players?.[n]?.finishedAt&&!oc.players?.[n]?.finishedAt)add('word:done:'+c.id+':'+n,other(n),n+' finished your word. Your turn.',target);
   if(c.status==='complete'&&oc?.status!=='complete')both('word:result:'+c.id,'Our Word challenge result is ready.',target);}
  const d=after.word?.daily,od=before.word?.daily;
  if(d){if(d.id!==od?.id)add('word:daily:'+d.id,other(d.startedBy),d.startedBy+' started today’s word. Same word, your turn.',target);
   if(od?.id===d.id&&d.status==='active')for(const n of people)if(n!==d.startedBy&&d.players?.[n]?.startedAt&&!od.players?.[n]?.startedAt&&!d.players?.[n]?.finishedAt)add('word:daily-started:'+d.id+':'+n,other(n),n+' started today’s word 👀',target);
   if(od?.id===d.id&&d.status==='active')for(const n of people)if(d.players?.[n]?.finishedAt&&!od.players?.[n]?.finishedAt&&!d.players?.[other(n)]?.finishedAt)add('word:daily-done:'+d.id+':'+n,other(n),n+' finished today’s word. Your turn.',target);
   if(d.status==='complete'&&od?.id===d.id&&od.status!=='complete')both('word:daily-result:'+d.id,'Today’s word result is ready.',target);}
 }
 const media=after.media,prior=before.media;if(media?.invitation?.id!==prior?.invitation?.id&&media?.invitation)add('media:'+media.invitation.id,media.invitation.to,media.owner+' invited you to Watch & Listen.',{tab:'together',game:'media',session:media.id,invitation:media.invitation.id});
 if(media&&prior?.invitation&&!media.invitation&&media.participants?.length===2)add('media:accepted:'+media.id,media.owner,'Your Watch & Listen invitation was accepted.',{tab:'together',game:'media',session:media.id});
 for(const c of after.court?.cases??[]){const old=before.court?.cases?.find(x=>x.id===c.id),target={tab:'together',game:'court',caseId:c.id};
  if(c.stage==='invited'&&(!old||old.round!==c.round))add('court:invite:'+c.id+':'+c.round,other(c.owner),c.owner+' invited you to Echo’s Court.',target,'invitation');
  if(old?.stage==='invited'&&c.stage==='statements')add('court:accept:'+c.id+':'+c.round,c.owner,'Your Echo’s Court invitation was accepted.',target);
  for(const q of c.questions??[])if(!old?.questions?.some(x=>x.id===q.id)&&!q.answer)add('court:q:'+q.id,q.target,'Echo has a question for you in Court.',target,'echo');
  if(['review','decided'].includes(c.stage)&&old?.stage!==c.stage)both('court:'+c.id+':'+c.round+':'+c.stage,'Echo’s Court has an update for you to review.',target);
 }
 for(const post of after.items??[]){const old=before.items?.find(x=>x.id===post.id),target={tab:'space',post:post.id};if(!old){if(post.daily?.notify)people.forEach(n=>add('daily:'+post.id+':'+n,n,'Echo shared a new post on your wall.',target,'daily'));if(post.by==='Echo'&&people.includes(post.requestedBy))add('post:'+post.id,other(post.requestedBy),'Echo shared a post in Our Space.',target,'wall');if(people.includes(post.by))add('post:'+post.id,other(post.by),new RegExp('(^|\\s)@'+other(post.by)+'\\b','i').test(post.title||'')?post.by+' mentioned you in a post.':post.by+' shared a post in Our Space.',target,'wall');continue;}
  if(post.type==='Plan'&&post.plan?.event?.id&&post.plan.event.id!==old.plan?.event?.id){
   const e=post.plan.event,body=e.action==='propose'?' proposed a time for your plan.':e.action==='confirm'?' confirmed your plan’s time.':e.action==='edit'?' updated your plan. Please review it again.':e.value==='yes'?' agreed to your plan idea.':e.value==='later'?' chose not now for your plan.':' suggested an alternative for your plan.';
   add('plan:'+post.id+':'+e.id,other(e.by),e.by+body,target,'wall');
  }
  for(const person of people){const pattern=new RegExp('(^|\\s)@'+person+'\\b','i');if(person!==actor&&pattern.test(post.title||'')&&!pattern.test(old.title||''))add('mention:'+post.id+':'+person+':'+post.revision,person,(actor||post.by)+' mentioned you in a post.',target,'wall');}
  for(const c of post.comments??[])if((!c.status||c.status==='sent')&&!old.comments?.some(x=>x.id===c.id&&(!x.status||x.status==='sent'))){if(c.by==='Echo'){const idx=post.comments.indexOf(c),requester=post.comments.slice(0,idx).findLast(x=>x.to==='Echo')?.by;if(requester)add('comment:'+c.id,requester,'Echo replied to your question on the wall.',{...target,comment:c.id},'echo');}else if(people.includes(c.by))add('comment:'+c.id,other(c.by),new RegExp('(^|\\s)@'+other(c.by)+'\\b','i').test(c.text||'')?c.by+' mentioned you in a comment.':c.by+' commented on your post.',{...target,comment:c.id},'wall');}
  for(const n of post.likes??[])if(n!==post.by&&!old.likes?.includes(n))add('like:'+post.id+':'+n+':'+post.revision,post.by,n+' liked your post.',target,'wall',true);
 }
 const listening=after.listening;if(listening?.status==='invited'&&listening.id!==before.listening?.id)add('listen:'+listening.id,other(listening.owner),listening.owner+' invited you to listen together.',{tab:'together',game:'playlist'},'invitation');
 foreverEvents(before,after,add);
 return out;
}

