import test from 'node:test';
import assert from 'node:assert/strict';
import {careChange,careReminders,careSnapshot} from '../care.mjs';

const fresh=()=>({version:1,personal:{profiles:{Safy:{zone:'Africa/Cairo'}}}});
const at=iso=>Date.parse(iso);

test('every other day counts from the last dose and notifies at the chosen time',()=>{
 const s=fresh();
 const med={name:'Ferroduonal',schedule:'alternate',until:'2026-12-18',notifyAt:'15:00',notes:'2 hours after lunch'};
 // A notification with no first day could never be sent, so it is refused instead of failing silently.
 assert.throws(()=>careChange(s,'Mahmoud','care.med.save',med,at('2026-11-28T08:00:00Z')),/first dose/);
 const {id}=careChange(s,'Mahmoud','care.med.save',{...med,startedOn:'2026-11-28'},at('2026-11-28T08:00:00Z'));
 assert.equal(careReminders(s,at('2026-11-28T14:00:00Z')).filter(r=>r.key.startsWith('care:med')).length,1);
 careChange(s,'Safy','care.entry.add',{kind:'dose',occurredAt:at('2026-11-28T14:30:00Z'),data:{med:id,status:'taken'}},at('2026-11-28T14:30:00Z'));
 assert.equal(careReminders(s,at('2026-11-28T15:00:00Z')).length,0,'nothing more once it is taken');
 assert.equal(careSnapshot(s,'Safy',at('2026-11-28T15:00:00Z')).meds[0].doneToday,true);
 const day=iso=>careSnapshot(s,'Safy',at(iso)).meds[0];
 assert.equal(day('2026-11-29T10:00:00Z').scheduledToday,false);
 assert.equal(day('2026-11-30T10:00:00Z').scheduledToday,true);
 assert.equal(careReminders(s,at('2026-11-30T12:00:00Z')).filter(r=>r.key.startsWith('care:med')).length,0); // before 15:00 Cairo
 const r=careReminders(s,at('2026-11-30T13:01:00Z')).filter(r=>r.key.startsWith('care:med'));
 assert.equal(r.length,1);assert.equal(r[0].to,'Safy');assert.equal(r[0].body,'Today is a Ferroduonal day · 2 hours after lunch.');
 assert.equal(careReminders(s,at('2026-11-29T13:01:00Z')).filter(r=>r.key.startsWith('care:med')).length,0);
 // After the end date it stops.
 assert.equal(day('2026-12-20T10:00:00Z').active,false);
});

test('an unlogged day never makes an every-other-day medicine daily',()=>{
 const s=fresh();
 const {id}=careChange(s,'Mahmoud','care.med.save',{name:'Iron',schedule:'alternate',startedOn:'2026-11-20'},at('2026-11-20T08:00:00Z'));
 assert.equal(careSnapshot(s,'Safy',at('2026-11-24T10:00:00Z')).meds[0].scheduledToday,true);
 assert.equal(careSnapshot(s,'Safy',at('2026-11-23T10:00:00Z')).meds[0].scheduledToday,false);
 assert.equal(careSnapshot(s,'Safy',at('2026-11-23T10:00:00Z')).meds[0].nextDay,'2026-11-24');
 assert.equal(careSnapshot(s,'Safy',at('2026-11-21T10:00:00Z')).meds[0].scheduledToday,false);
});

test('appointment notification on the day and time Mahmoud picks',()=>{
 const s=fresh();
 careChange(s,'Mahmoud','care.appt.save',{date:'2026-12-18',kind:'visit',title:'Hematology follow-up',notifyOn:'2026-12-17',notifyAt:'20:00'},at('2026-11-28T08:00:00Z'));
 assert.equal(careReminders(s,at('2026-12-17T17:30:00Z')).length,0); // 19:30 Cairo, before the chosen time
 const r=careReminders(s,at('2026-12-17T18:01:00Z'));
 assert.equal(r.length,1);assert.equal(r[0].to,'Safy');assert.equal(r[0].body,'Tomorrow: Hematology follow-up.');
 assert.throws(()=>careChange(s,'Mahmoud','care.appt.save',{date:'2026-12-18',kind:'visit',title:'X',notifyOn:'2026-12-19',notifyAt:'20:00'}),/before the visit/);
});
