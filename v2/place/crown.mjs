const players=['Mahmoud','Safy'];
const empty=()=>({Mahmoud:0,Safy:0});
const leader=t=>t.Mahmoud===t.Safy?null:t.Mahmoud>t.Safy?'Mahmoud':'Safy';
export function crownTotals(s){updateCrown(s);return {...s.competition.totals};}
// One-time import preserves all historical win totals, including trimmed history.
export function updateCrown(s){
 if(s.competition?.schema===2)return;
 const previous=s.competition;
 const c=s.competition={schema:2,totals:empty(),games:{},results:{},holder:null,revision:0,events:[]};const history=[];
 for(const [key,title] of [['domino','Dominoes'],['ocho','Ocho']]){const old=previous?.games?.[key]?{wins:previous.games[key].wins,history:Object.values(previous.results||{}).filter(r=>r.game===key).map(r=>({...r,id:r.matchId,status:'complete'}))}:s[key]?.records?.shared;const wins={...empty(),...old?.wins};c.games[key]={title,wins};for(const n of players)c.totals[n]+=wins[n];
 for(const r of old?.history??[]){if(!players.includes(r.winner)||!['complete','completed'].includes(r.status))continue;const id=JSON.stringify([key,r.id]);if(c.results[id])continue;c.results[id]={game:key,matchId:r.id,winner:r.winner,at:r.at??r.date};history.push(c.results[id]);}}
 const running={...c.totals};for(const r of history)running[r.winner]--;c.holder=leader(running);
 history.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||JSON.stringify([a.game,a.matchId]).localeCompare(JSON.stringify([b.game,b.matchId])));
 for(const r of history){running[r.winner]++;c.holder=leader(running)??c.holder;}
 c.holder=leader(c.totals)??c.holder;
 if(previous&&Object.entries(previous.games||{}).every(([key,g])=>['domino','ocho'].includes(key)||players.every(n=>!g.wins?.[n]))){c.holder=leader(c.totals)??previous.holder??c.holder;c.revision=previous.revision||0;c.events=previous.events||[];}
}
// Server-only integration point for any new competitive game. Call before updating
// its legacy ledger, within the same persisted transaction as match completion.
export function recordCompetitiveResult(s,{game,title,matchId,participants,mode,status,winner},now=Date.now()){
 updateCrown(s);
 if(!['domino','ocho','word','billiards'].includes(game)||mode!=='shared'||status!=='complete'||!players.includes(winner)||participants?.length!==2||!players.every(n=>participants.includes(n)))return false;
 if(typeof game!=='string'||!game||typeof matchId!=='string'||!matchId)throw new Error('Competitive results require a game and stable match ID.');
 const c=s.competition,key=JSON.stringify([game,matchId]);if(c.results[key])return false;
 c.results[key]={game,matchId,winner,at:new Date(now).toISOString()};
 if(!Object.hasOwn(c.games,game))Object.defineProperty(c.games,game,{value:{title:title||game,wins:empty()},enumerable:true,writable:true,configurable:true});
 c.games[game].wins[winner]++;c.totals[winner]++;const holder=leader(c.totals)??c.holder;
 if(holder!==c.holder){c.revision++;c.events.unshift({id:c.revision,holder,totals:{...c.totals},at:new Date(now).toISOString()});c.events=c.events.slice(0,30);}c.holder=holder;return true;
}
export function crownSnapshot(s,who){if(!players.includes(who))return null;updateCrown(s);const c=s.competition;const games={...c.games};if(!games.word)games.word={title:'Our Word',wins:empty()};if(!games.billiards)games.billiards={title:'Billiards',wins:empty()};return {mode:'shared',holder:c.holder,totals:{...c.totals},revision:c.revision,events:c.events,breakdown:Object.fromEntries(Object.entries(games).map(([k,g])=>[k,g.wins])),gameTitles:Object.fromEntries(Object.entries(games).map(([k,g])=>[k,g.title]))};}

// Score history, one row per Riyadh day, rebuilt from the stored matches and always ending on the current totals.
// Wins whose match was not kept (older trimmed history) are never guessed: days they could belong to are folded into `before`.
const dayOf=at=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at));
export function crownHistory(s,who){
 if(!players.includes(who))return null;updateCrown(s);const c=s.competition;
 const known=Object.values(c.results).filter(r=>players.includes(r.winner)&&Object.hasOwn(c.games,r.game)&&Number.isFinite(Date.parse(r.at))).map(r=>({game:r.game,winner:r.winner,time:Date.parse(r.at),day:dayOf(r.at)})).sort((a,b)=>a.time-b.time);
 let folded='';for(const [key,g] of Object.entries(c.games)){const mine=known.filter(r=>r.game===key),missing=players.reduce((n,p)=>n+(g.wins[p]||0),0)-mine.length;if(missing>0){const until=mine[0]?.day??known.at(-1)?.day??'';if(until>folded)folded=until;}}
 const shown=known.filter(r=>r.day>folded),running={...c.totals};for(const r of shown)running[r.winner]--;
 const before=running.Mahmoud||running.Safy?{totals:{...running},day:folded||null}:null,days=[];let holder=leader(running);
 for(const r of shown){let d=days.at(-1);if(d?.day!==r.day){d={day:r.day,wins:empty(),games:{},totals:null,crown:null};days.push(d);}d.wins[r.winner]++;(d.games[r.game]??=empty())[r.winner]++;running[r.winner]++;const now=leader(running)??holder;if(holder&&now!==holder)d.crown=now;holder=now;d.totals={...running};}
 return {totals:{...c.totals},before,days,gameTitles:Object.fromEntries(Object.entries(c.games).map(([k,g])=>[k,g.title]))};
}
