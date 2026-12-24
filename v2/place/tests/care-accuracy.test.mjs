import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {careChange,careSnapshot,careReminders,careSeedFromEnv,printedNumber} from '../care.mjs';import {careDocumentHTML} from '../care-document.mjs';
const now=Date.parse('2026-12-24T18:00:00Z'),DAY=86400000,fresh=()=>({version:0,personal:{profiles:{}}});
const lab=x=>({test:'Test',unit:'',lo:null,hi:null,date:'2026-12-22',verified:true,...x,value:x.value===undefined?printedNumber(x.valueText):x.value});
const one=x=>{const s=fresh();careChange(s,'Mahmoud','care.lab.save',lab(x),now);return careSnapshot(s,'Mahmoud',now).labs[0];};
const doc=(s,who='Mahmoud',at=now)=>careDocumentHTML(careSnapshot(s,who,at),{who,now:at}).replace(/<style>[\s\S]*?<\/style>/,'').replace(/<[^>]+>/g,'|').replace(/\|+/g,'|');
const cases=[['250,000',250000],['1,250,000',1250000],['4,500.5',4500.5],['10,4',10.4],['0,500',0.5],['11.20',11.2],['7',7],['٢٥٠٬٠٠٠',250000],['١٠٫٤',10.4],['Negative',null],['<0.5',null],['1.2 x 10^3',null],['12-14',null],['',null],['.5',0.5],['1,25,000',null],['10 12',null],['250 000',250000],['١٠،٤',10.4]];
test('printed numbers are read the way they are written, the same on the page and the server',()=>{
 const js=readFileSync(new URL('../public/care.js',import.meta.url),'utf8'),page=new Function(js.slice(js.indexOf('function printedNumber'),js.indexOf('function labForm'))+'return printedNumber;')();
 for(const [text,value] of cases){assert.equal(printedNumber(text),value,text);assert.equal(page(text),value,'page '+text);}
});
test('a value that disagrees with its printed text, or a future date, is refused',()=>{
 assert.throws(()=>one({valueText:'250,000',value:250}),/does not match/);assert.throws(()=>one({valueText:'Negative',value:0}),/does not match/);assert.throws(()=>one({valueText:'11.2',value:null}),/does not match/);
 assert.throws(()=>one({valueText:'5',date:'2027-12-22'}),/future/);assert.throws(()=>one({valueText:''}),/exactly as printed/);
 assert.equal(one({valueText:'250,000',lo:150000,hi:450000}).status,'in');
});
test('word and limit results get a status only when the sheet makes it certain',()=>{
 for(const [valueText,extra,want] of [['Negative',{rangeText:'Negative'},'in'],['Positive',{rangeText:'Negative'},'differs'],['Trace',{rangeText:'Nil'},'differs'],['Brown',{rangeText:'Normal'},'none'],['Negative',{},'none'],['<0.5',{hi:5},'in'],['<0.5',{lo:0,hi:5},'in'],['<5',{lo:11,hi:300},'below'],['<20',{lo:11,hi:300},'none'],['<10',{hi:5},'none'],['>1000',{lo:11,hi:300},'above'],['>90',{lo:60},'in'],['>50',{lo:60},'none'],['Trace',{rangeText:'Negative - Trace'},'none'],['Positive',{rangeText:'Negative or weak positive'},'none'],['Negative / Positive',{rangeText:'Negative'},'none'],['<=11',{lo:11},'none'],['>=300',{hi:300},'none'],['<-5',{lo:-2,hi:2},'none'],['<11',{lo:11},'below'],['Absent',{rangeText:'Normal'},'none'],['Present',{rangeText:'Normal'},'none'],['Abnormal',{rangeText:'Normal'},'differs'],['Normal',{rangeText:'Normal.'},'in'],['(-ve)',{rangeText:'-ve'},'in'],['++',{rangeText:'Negative'},'differs']])assert.equal(one({valueText,...extra}).status,want,valueText+JSON.stringify(extra));
 const s=fresh();for(const [d,v] of [['2026-12-01','Positive'],['2026-12-22','Negative']])careChange(s,'Mahmoud','care.lab.save',lab({valueText:v,rangeText:'Negative',date:d}),now);assert.equal(careSnapshot(s,'Safy',now).labs[0].trend,'incompatible');
 assert.match(doc((()=>{const x=fresh();careChange(x,'Mahmoud','care.lab.save',lab({test:'Occult blood',valueText:'Positive',rangeText:'Negative'}),now);return x;})()),/outside the lab’s range\|Occult blood: \|Positive/);
});
test('finished, stopped and coming medicines all stay in the file with their real schedule',()=>{
 const s=fresh(),add=x=>careChange(s,'Mahmoud','care.med.save',{times:[],...x},now).id;
 add({name:'IronDone',schedule:'alternate',until:'2026-12-18'});add({name:'Now',schedule:'alternate',startedOn:'2026-12-20'});add({name:'Soon',schedule:'weekly',weekday:0,startedOn:'2027-01-03'});const x=add({name:'Halted',schedule:'daily',times:['09:00'],notifyAt:'09:00'});careChange(s,'Mahmoud','care.med.stop',{id:x,revision:1,stoppedOn:'2026-12-24'},now);
 const v=careSnapshot(s,'Mahmoud',now),by=n=>v.meds.find(m=>m.name===n);assert.deepEqual([by('IronDone').ended,by('IronDone').endedOn,by('Now').active,by('Soon').ended,by('Halted').active],[true,'2026-12-18',true,false,false]);
 assert.equal(careReminders(s,now).length,0,'a stopped medicine is never announced');
 const d=doc(s);assert.match(d,/IronDone \|\(finished 18 Dec 2026\)/);assert.match(d,/Now\|\|?every other day/);assert.match(d,/Soon \|\(starts 3 Jan 2027\)\|+weekly on Sunday/);assert.match(d,/Halted \|\(stopped 24 Dec 2026\)\|+daily · 09:00/);
});
test('every-other-day rhythm with no logging, through a whole month',()=>{
 const s=fresh();careChange(s,'Mahmoud','care.med.save',{name:'Iron',schedule:'alternate',startedOn:'2026-12-01',notifyAt:'10:00',until:'2026-12-18'},now);
 const days=[...Array(31)].map((_,i)=>Date.parse('2026-12-01T12:00:00Z')+i*DAY).filter(t=>careReminders(s,t).length).map(t=>new Date(t).getUTCDate());assert.deepEqual(days,[1,3,5,7,9,11,13,15,17]);
});
test('a double tap cannot log the same every-other-day dose twice',()=>{
 const s=fresh(),{id}=careChange(s,'Mahmoud','care.med.save',{name:'Iron',schedule:'alternate',startedOn:'2026-12-24'},now),dose=()=>careChange(s,'Safy','care.entry.add',{kind:'dose',data:{med:id,status:'taken',slot:null}},now);dose();assert.throws(dose,/already logged/);
 assert.equal(careSnapshot(s,'Safy',now).meds[0].nextDay,'2026-12-26');
});
test('the chosen appointment notification survives an edit and works with the evening one off',()=>{
 const s=fresh(),{id}=careChange(s,'Mahmoud','care.appt.save',{date:'2026-12-30',kind:'visit',title:'GI',remind:false,notifyOn:'2026-12-29',notifyAt:'09:00'},now),a=careSnapshot(s,'Mahmoud',now).appointments[0];assert.deepEqual([a.notifyOn,a.notifyAt],['2026-12-29','09:00']);
 careChange(s,'Mahmoud','care.appt.save',{...a,id,revision:a.revision,title:'GI visit'},now);assert.deepEqual(careReminders(s,Date.parse('2026-12-29T08:00:00Z')).map(r=>r.body),['Tomorrow: GI visit.']);
});
test('the doctor file has symptoms only: no notes, to-dos, sleep or “Only me”',()=>{
 const s=fresh();for(const [who,x] of [['Safy',{kind:'note',visibility:'private',data:{text:'PRIVATE'}}],['Mahmoud',{kind:'note',data:{text:'TODO',todo:true}}],['Mahmoud',{kind:'sleep',data:{start:now-DAY,end:now-DAY+6*3600000}}],['Safy',{kind:'period',visibility:'private',data:{state:'start',flow:'heavy'}}],['Safy',{kind:'belly',data:{pain:3}}]])careChange(s,who,'care.entry.add',x,now);
 const d=doc(s,'Safy');assert.doesNotMatch(d,/PRIVATE|TODO|sleep|Periods/);assert.match(d,/belly pain 3\/5/);
});
test('second review: private doses, old rows, bad import rows, restarts and unit changes',()=>{
 let s=fresh();const med={name:'Iron',schedule:'alternate',times:[]},{id}=careChange(s,'Mahmoud','care.med.save',med,now);careChange(s,'Safy','care.entry.add',{kind:'dose',visibility:'private',data:{med:id,status:'taken'}},now);
 assert.throws(()=>careChange(s,'Mahmoud','care.med.save',{...med,id,revision:1,notifyAt:'10:00'},now),/first dose/,'a private dose is never revealed');
 s=fresh();s.care={id:'c',entries:[],labs:[{id:'x',...lab({test:'Hemoglobin',valueText:'11.2'}),valueText:'11.2 H',value:11.2,revision:1}],meds:[],revision:0};assert.throws(()=>careChange(s,'Mahmoud','care.lab.save',{...lab({test:'Hemoglobin',valueText:'11.2 H'}),id:'x',revision:1},now),/number alone/);assert.equal(s.care.labs[0].value,11.2);
 s=fresh();const raw=Buffer.from(JSON.stringify({labs:[{...lab({test:'Bad',valueText:'11.2 %'}),value:11.2},lab({test:'Good',valueText:'5'})]})).toString('base64');assert.deepEqual(careSeedFromEnv(s,raw,now),{added:1,skipped:0,refused:1,changed:true});
 assert.throws(()=>careChange(fresh(),'Mahmoud','care.labs.import',{labs:[lab({test:'MCV',valueText:'5',date:'2030-01-01'})]},now),/^.*MCV: .*future/);
 s=fresh();const b=careChange(s,'Mahmoud','care.med.save',{...med,startedOn:'2026-12-01'},now).id;careChange(s,'Mahmoud','care.entry.add',{kind:'dose',occurredAt:Date.parse('2026-12-03T10:00:00Z'),data:{med:b,status:'taken'}},now);careChange(s,'Mahmoud','care.med.save',{...med,id:b,revision:1,startedOn:'2026-12-24'},now);assert.equal(careSnapshot(s,'Safy',now).meds[0].scheduledToday,true);
 s=fresh();const t=careChange(s,'Mahmoud','care.med.save',{...med,startedOn:'2026-12-24'},now).id;careChange(s,'Safy','care.entry.add',{kind:'dose',data:{med:t,status:'taken'}},now);careChange(s,'Mahmoud','care.med.save',{...med,id:t,revision:1,startedOn:'2026-12-24',times:['15:00'],notifyAt:'15:00'},now);assert.equal(careReminders(s,now).length,0);
 s=fresh();careChange(s,'Mahmoud','care.labs.import',{labs:[lab({test:'Hemoglobin',valueText:'121',unit:'g/L',date:'2026-11-01'}),lab({test:'Hemoglobin',valueText:'11.9',unit:'g/dL'})]},now);assert.match(doc(s),/121 g\/L/);assert.doesNotMatch(doc(s),/Trends of key tests/);
 s=fresh();careChange(s,'Safy','care.entry.add',{kind:'period',occurredAt:now-5*DAY,data:{state:'start'}},now);careChange(s,'Safy','care.entry.add',{kind:'period',visibility:'private',data:{state:'end'}},now);assert.doesNotMatch(doc(s,'Safy'),/ongoing/);
});
test('third review: changed times, one bad seed row of any kind',()=>{
 let s=fresh();const med={name:'Iron',schedule:'daily',times:['09:00'],notifyAt:'10:00'},{id}=careChange(s,'Mahmoud','care.med.save',med,now);careChange(s,'Safy','care.entry.add',{kind:'dose',data:{med:id,status:'taken',slot:'09:00'}},now);careChange(s,'Mahmoud','care.med.save',{...med,id,revision:1,times:['11:00']},now);assert.equal(careReminders(s,now).length,0);
 s=fresh();careChange(s,'Mahmoud','care.med.save',{...med,times:['09:00','21:00']},now);const m=s.care.meds[0].id;careChange(s,'Safy','care.entry.add',{kind:'dose',data:{med:m,status:'taken',slot:'09:00'}},now);assert.deepEqual(careSnapshot(s,'Safy',now).meds[0].pendingToday,['21:00']);
 s=fresh();careChange(s,'Mahmoud','care.lab.save',lab({test:'MCV',valueText:'80'}),now);const raw=Buffer.from(JSON.stringify({updates:{labs:[{matchTest:'MCV',matchDate:'2026-12-22',valueText:'bad 5'}]},meds:[{name:'X',schedule:'as-needed',notifyAt:'10:00'}],appointments:[{date:'nope'}],milestones:[{date:'2026-12-22',kind:'visit',title:'Kept'}]})).toString('base64');
 assert.deepEqual(careSeedFromEnv(s,raw,now),{added:1,skipped:0,refused:3,changed:true});assert.equal(s.care.labs[0].valueText,'80');
});
test('a dose whose time was changed is matched to the nearest new time',()=>{
 const s=fresh(),med={name:'Two',schedule:'daily',times:['09:00','21:00']},{id}=careChange(s,'Mahmoud','care.med.save',med,now);careChange(s,'Safy','care.entry.add',{kind:'dose',data:{med:id,status:'taken',slot:'21:00'}},now);careChange(s,'Mahmoud','care.med.save',{...med,id,revision:1,times:['09:00','22:00']},now);assert.deepEqual(careSnapshot(s,'Safy',now).meds[0].pendingToday,['09:00']);
 assert.equal(careSeedFromEnv(fresh(),Buffer.from(JSON.stringify({updates:{labs:[null]}})).toString('base64'),now).refused,1);
});
