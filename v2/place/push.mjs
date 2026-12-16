import webpush from 'web-push';
import {createHash,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {check,names} from './domain.mjs';
import {attentionEvents} from './push-events.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
export function validateSubscription(raw){
 check(raw&&typeof raw.endpoint==='string'&&raw.endpoint.length<4096,'Invalid notification subscription.');let u;try{u=new URL(raw.endpoint);}catch{check(false,'Invalid notification endpoint.');}
 const h=u.hostname,allowed=h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h.endsWith('.push.services.mozilla.com')||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h.endsWith('.notify.windows.com');
 check(allowed&&u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443'),'Unsupported notification provider.');
 const keys=raw.keys;check(keys&&typeof keys.p256dh==='string'&&/^[\w-]+$/.test(keys.p256dh)&&Buffer.from(keys.p256dh,'base64url').length===65&&Buffer.from(keys.p256dh,'base64url')[0]===4&&typeof keys.auth==='string'&&/^[\w-]+$/.test(keys.auth)&&Buffer.from(keys.auth,'base64url').length===16,'Invalid notification keys.');
 return {endpoint:u.href,keys:{p256dh:keys.p256dh,auth:keys.auth}};
}
export class PushNotifications{
 constructor(store,{secret,origin,send=webpush.sendNotification.bind(webpush),now=Date.now}={}){
  this.store=store;this.db=store.db;this.send=send;this.now=now;this.origin=origin;this.key=createHash('sha256').update(secret).digest();this.busy=false;this.previous=store.state();
  this.db.exec(`CREATE TABLE IF NOT EXISTS push_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER NOT NULL,owner TEXT NOT NULL,device TEXT NOT NULL,event TEXT NOT NULL,delivery TEXT NOT NULL,code TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS push_audit_device ON push_audit(owner,device,at);
 CREATE TABLE IF NOT EXISTS push_delivery_status(id TEXT PRIMARY KEY,created INTEGER NOT NULL,accepted INTEGER,result TEXT,received INTEGER);
 CREATE TABLE IF NOT EXISTS push_meta(id INTEGER PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS push_subscriptions(id TEXT PRIMARY KEY,owner TEXT NOT NULL,session TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS push_presence(client TEXT PRIMARY KEY,owner TEXT NOT NULL,session TEXT NOT NULL,visible INTEGER NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS notification_inbox(id TEXT PRIMARY KEY,owner TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,readAt INTEGER);
 CREATE TABLE IF NOT EXISTS push_seen(id TEXT PRIMARY KEY,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS push_queue(id TEXT PRIMARY KEY,owner TEXT NOT NULL,topic TEXT NOT NULL,body TEXT NOT NULL,due INTEGER NOT NULL,expires INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0);`);
  if(!this.db.prepare('PRAGMA table_info(push_presence)').all().some(c=>c.name==='sequence'))this.db.exec('ALTER TABLE push_presence ADD COLUMN sequence INTEGER NOT NULL DEFAULT 0');
  if(!this.db.prepare('PRAGMA table_info(push_subscriptions)').all().some(c=>c.name==='installation'))this.db.exec('ALTER TABLE push_subscriptions ADD COLUMN installation TEXT');
  this.pruneSubscriptions();
  const saved=this.db.prepare('SELECT body FROM push_meta WHERE id=1').get();this.vapid=saved?this.open(saved.body):webpush.generateVAPIDKeys();if(!saved)this.db.prepare('INSERT INTO push_meta VALUES(1,?)').run(this.seal(this.vapid));
  this.bindingEvidence();
  // Starting the notification service never replays historical chat.
  for(const m of store.messages())if(m.status==='sent')this.mark('message:'+m.id);
 }
 seal(v){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',this.key,iv);return Buffer.concat([iv,c.update(JSON.stringify(v)),c.final(),c.getAuthTag()]).toString('base64');}
 open(v){const b=Buffer.from(v,'base64'),d=createDecipheriv('aes-256-gcm',this.key,b.subarray(0,12));d.setAuthTag(b.subarray(-16));return JSON.parse(Buffer.concat([d.update(b.subarray(12,-16)),d.final()]).toString());}
 mark(key){return this.db.prepare('INSERT OR IGNORE INTO push_seen VALUES(?,?)').run(key,this.now()).changes>0;}
 visible(who){return !!this.db.prepare('SELECT 1 FROM push_presence p JOIN sessions s ON p.session=s.id WHERE p.owner=? AND p.visible=1 AND p.updated>? AND s.expires>?').get(who,this.now()-5000,this.now());}
 // Mahmoud's own choice: a notification each time Safy opens Our Place. Only Mahmoud has this setting; it is off until he turns it on.
 onlineAlert(value){
  this.db.exec('CREATE TABLE IF NOT EXISTS online_alerts(owner TEXT PRIMARY KEY,enabled INTEGER NOT NULL)');
  if(value!==undefined){check(typeof value==='boolean','Invalid choice.');this.db.prepare('INSERT INTO online_alerts VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET enabled=excluded.enabled').run('Mahmoud',value?1:0);}
  return !!this.db.prepare('SELECT enabled FROM online_alerts WHERE owner=?').get('Mahmoud')?.enabled;
 }
 presence(who,sid,data){
  check(typeof data.client==='string'&&/^[\w-]{16,80}$/.test(data.client)&&typeof data.visible==='boolean','Invalid visibility update.');
  const sequence=data.sequence??0;check(Number.isSafeInteger(sequence)&&sequence>=0,'Invalid visibility sequence.');
  // A fresh open, not a heartbeat or a quick close-and-reopen: none of Safy's devices reported in the last minute.
  const opening=who==='Safy'&&data.visible&&!this.db.prepare('SELECT 1 FROM push_presence WHERE owner=? AND updated>?').get(who,this.now()-60000);
  const changed=this.db.prepare('INSERT INTO push_presence(client,owner,session,visible,updated,sequence) VALUES(?,?,?,?,?,?) ON CONFLICT(client) DO UPDATE SET owner=excluded.owner,session=excluded.session,visible=excluded.visible,updated=excluded.updated,sequence=excluded.sequence WHERE excluded.sequence>push_presence.sequence OR excluded.sequence=0 AND push_presence.sequence=0').run(data.client,who,sid,data.visible?1:0,this.now(),sequence).changes;
  if(changed&&opening&&this.onlineAlert())this.enqueue({key:'online:Safy:'+this.now(),to:'Mahmoud',body:'Safy is online 💚',target:{tab:'chat'},kind:'activity'});
  // Foreground suppression is per login/device at send time, never account-wide.
 }
 registered(who,sid,endpoint){return typeof endpoint==='string'&&!!this.db.prepare('SELECT 1 FROM push_subscriptions WHERE id=? AND owner=? AND session=?').get(digest(endpoint),who,sid);}

 audit(owner,device,event,delivery='',code=''){
  this.db.prepare('INSERT INTO push_audit(at,owner,device,event,delivery,code) VALUES(?,?,?,?,?,?)').run(this.now(),owner,device,event,delivery,String(code).slice(0,60));
  console.info(JSON.stringify({event:'push_lifecycle',at:this.now(),owner,device:device.slice(0,12),stage:event,delivery:delivery.slice(0,24),code:String(code).slice(0,60)}));
 }
 clientEvent(who,d){
  check(d&&typeof d==='object'&&!Array.isArray(d),'Invalid client event.');
  check(['permission','worker','server','device','device-retry','save','verify','bind'].includes(d.stage),'Invalid client stage.');
  check(typeof d.deviceId==='string'&&/^[\w-]{16,80}$/.test(d.deviceId),'Invalid device identity.');
  check(typeof d.version==='string'&&/^[\w.-]{1,60}$/.test(d.version),'Invalid client version.');
  const name=['AbortError','NotAllowedError','InvalidStateError','NotSupportedError','TypeError','TimeoutError','Error'].includes(d.name)?d.name:'OtherError';
  const reason=['push-service-error','network-error','timeout','other'].includes(d.reason)?d.reason:'other';
  const permission=['granted','denied','default'].includes(d.permission)?d.permission:'unknown';
  const browser=typeof d.browser==='string'&&/^(Chrome|CriOS|Firefox|FxiOS|Version)\/[0-9.]{1,25}$/.test(d.browser)?d.browser:'unknown';
  const platform=['ios','android','other'].includes(d.platform)?d.platform:'other',device=digest('installation:'+d.deviceId);
  const detail={name,reason,version:d.version,permission,browser,platform,standalone:d.standalone===true,online:d.online===true,sinceOffMs:Number.isSafeInteger(d.sinceOffMs)&&d.sinceOffMs>=0&&d.sinceOffMs<=30*86400000?d.sinceOffMs:null};
  this.audit(who,device,'client-'+d.stage,'',name+':'+reason);
  console.info(JSON.stringify({event:'push_client',owner:who,device:device.slice(0,12),stage:d.stage,...detail}));
 }
 provider(sub){const h=new URL(sub.endpoint).hostname;return h.includes('push.apple.com')?'apple':h.includes('mozilla.com')?'mozilla':h.includes('notify.windows.com')?'windows':'fcm';}
 bindingEvidence(){
  // Read-only inventory. No raw endpoint, session, installation ID or keys.
  for(const row of this.db.prepare('SELECT p.*,s.expires,(SELECT COUNT(*) FROM push_subscriptions x WHERE x.owner=p.owner AND x.session=p.session) AS sameSession FROM push_subscriptions p LEFT JOIN sessions s ON s.id=p.session').all()){
   let provider='unreadable';try{provider=this.provider(this.open(row.body));}catch{}
   console.info(JSON.stringify({event:'push_binding',owner:row.owner,device:row.id.slice(0,12),sessionGroup:digest('session:'+row.session).slice(0,12),installation:row.installation?digest('installation:'+row.installation).slice(0,12):null,provider,rowsInSession:row.sameSession,created:row.created,sessionExpires:row.expires}));
  }
 }
 history(who,endpoint){return typeof endpoint==='string'?this.db.prepare('SELECT at,event,delivery,code FROM push_audit WHERE owner=? AND device=? ORDER BY id DESC LIMIT 40').all(who,digest(endpoint)):[];}
 deviceVisible(sid){return !!this.db.prepare('SELECT 1 FROM push_presence WHERE session=? AND visible=1 AND updated>?').get(sid,this.now()-5000);}
 receiptToken(sub,payload,delivery){return this.seal({purpose:'push-receipt-v1',owner:sub.owner,device:sub.id,delivery,created:payload.createdAt,expires:this.now()+86400000});}
 tokenReceipt(token,result,version=''){
  check(typeof version==='string'&&version.length<=60&&/^[\w.-]*$/.test(version),'Invalid worker version.');
  check(typeof token==='string'&&token.length<2000,'Invalid receipt.',403);let proof;try{proof=this.open(token);}catch{check(false,'Invalid receipt.',403);}
  check(proof?.purpose==='push-receipt-v1'&&proof.expires>this.now()&&names.includes(proof.owner),'Expired or invalid receipt.',403);
  check(['received','shown','foreground','expired','wrong-account','auth-required','auth-unavailable','invalid-payload','display-failed'].includes(result),'Invalid receipt result.');
  if(this.db.prepare('SELECT 1 FROM push_audit WHERE delivery=? AND event=?').get(proof.delivery,result))return;
  this.audit(proof.owner,proof.device,result,proof.delivery,version);
  if(result!=='received')this.db.prepare('UPDATE push_delivery_status SET result=?,received=? WHERE id=? AND created=?').run(result,this.now(),proof.device,proof.created);
 }
 deliveryStatus(who,sid,endpoint){if(!this.registered(who,sid,endpoint))return null;return this.db.prepare('SELECT accepted,result,received FROM push_delivery_status WHERE id=?').get(digest(endpoint))??null;}
 receipt(who,sid,data){
  if(!data.endpoint)return; // Older installed workers only send a tag.
  check(this.registered(who,sid,data.endpoint),'This device is not registered.');
  check(Number.isFinite(data.createdAt),'Invalid notification receipt time.');
  this.db.prepare('UPDATE push_delivery_status SET result=?,received=? WHERE id=? AND created=?').run(data.result,this.now(),digest(data.endpoint),data.createdAt);
 }
 pruneSubscriptions(){
  const stale=this.db.prepare('SELECT p.id,p.owner,s.expires FROM push_subscriptions p LEFT JOIN sessions s ON s.id=p.session WHERE s.id IS NULL OR s.expires<=?').all(this.now());
  for(const sub of stale){
   this.audit(sub.owner,sub.id,'subscription-pruned','',sub.expires==null?'session-revoked':'session-expired');
   this.db.prepare('DELETE FROM push_subscriptions WHERE id=?').run(sub.id);
   this.db.prepare('DELETE FROM push_delivery_status WHERE id=?').run(sub.id);
  }
  this.nextPrune=this.now()+60000;
 }
 subscribe(who,sid,raw){
  const sub=validateSubscription(raw),id=digest(sub.endpoint);
  check(raw.deviceId==null||typeof raw.deviceId==='string'&&/^[\w-]{16,80}$/.test(raw.deviceId),'Invalid device identity.');
  check(raw.previousEndpoint==null||typeof raw.previousEndpoint==='string'&&raw.previousEndpoint.length<4096,'Invalid previous subscription.');
  check(this.db.prepare('SELECT 1 FROM sessions WHERE id=? AND expires>?').get(sid,this.now()),'Sign in again to reconnect notifications.',401);
  // Dead login bindings must never consume device capacity. Keep active devices.
  this.pruneSubscriptions();
  try{return this.store.tx(()=>{
   const existing=this.db.prepare('SELECT * FROM push_subscriptions WHERE id=?').get(id);
   const previous=raw.previousEndpoint?this.db.prepare('SELECT * FROM push_subscriptions WHERE id=? AND owner=? AND session=?').get(digest(raw.previousEndpoint),who,sid):null;
   const installation=raw.deviceId||(existing?.owner===who?existing.installation:null)||previous?.installation||null;
   const replaced=this.db.prepare('SELECT id FROM push_subscriptions WHERE owner=? AND id<>? AND ((installation IS NOT NULL AND installation=?) OR id=?)').all(who,id,installation,previous?.id??'');
   const count=this.db.prepare('SELECT COUNT(*) n FROM push_subscriptions WHERE owner=?').get(who).n;
   if(count-replaced.length>=10&&existing?.owner!==who){check(false,'Ten active devices are already connected. Turn off notifications on an unused device.',409);}
   for(const old of replaced){this.db.prepare('DELETE FROM push_subscriptions WHERE id=?').run(old.id);this.db.prepare('DELETE FROM push_delivery_status WHERE id=?').run(old.id);this.audit(who,old.id,'subscription-replaced');}
   this.db.prepare('INSERT INTO push_subscriptions(id,owner,session,body,created,installation) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET owner=excluded.owner,session=excluded.session,body=excluded.body,installation=excluded.installation').run(id,who,sid,this.seal(sub),this.now(),installation);
   if(!existing||existing.owner!==who||existing.session!==sid||existing.installation!==installation){this.audit(who,id,'registered','',this.provider(sub));this.bindingEvidence();}
   return {id};
  });}catch(e){if(e.status===409)this.audit(who,id,'registration-blocked','','active-device-limit');throw e;}
 }

 unsubscribe(who,endpoint){check(typeof endpoint==='string','Invalid subscription.');this.audit(who,digest(endpoint),'disabled');this.db.prepare('DELETE FROM push_subscriptions WHERE id=? AND owner=?').run(digest(endpoint),who);}
 logout(sid){for(const sub of this.db.prepare('SELECT id,owner FROM push_subscriptions WHERE session=?').all(sid))this.audit(sub.owner,sub.id,'logged-out');this.db.prepare('DELETE FROM push_subscriptions WHERE session=?').run(sid);this.db.prepare('DELETE FROM push_presence WHERE session=?').run(sid);}
 test(who,sid,endpoint){
 check(this.registered(who,sid,endpoint),'Enable notifications on this device first.');
 const key='test:'+randomBytes(12).toString('hex');
 this.enqueue({key,to:who,kind:'test',subscriptionId:digest(endpoint),body:'Your test notification arrived.',target:{tab:'space'}});
 }
 inbox(who){return this.db.prepare('SELECT id,body,created,readAt FROM notification_inbox WHERE owner=? ORDER BY created DESC LIMIT 100').all(who).map(r=>({...JSON.parse(r.body),id:r.id,created:r.created,readAt:r.readAt}));}
 seenInbox(who,ids){check(Array.isArray(ids)&&ids.length<=100&&ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=300),'Choose valid notifications.');const update=this.db.prepare('UPDATE notification_inbox SET readAt=COALESCE(readAt,?) WHERE owner=? AND id=?');const now=this.now();for(const id of new Set(ids))update.run(now,who,id);}
 readInbox(who,id){check(typeof id==='string'&&id.length<=300,'Choose a notification.');this.db.prepare('UPDATE notification_inbox SET readAt=? WHERE owner=? AND id=?').run(this.now(),who,id);}
 enqueue(e){if(!this.mark(e.key))return;
 if(['wall','daily','invitation'].includes(e.kind)||/invited you|mentioned you/.test(e.body)){this.db.prepare('INSERT OR IGNORE INTO notification_inbox VALUES(?,?,?,?,NULL)').run(e.key,e.to,JSON.stringify({body:e.body,target:e.target}),this.now());this.db.prepare('DELETE FROM notification_inbox WHERE owner=? AND id NOT IN (SELECT id FROM notification_inbox WHERE owner=? ORDER BY created DESC LIMIT 100)').run(e.to,e.to);}
const topic=digest(e.to+':'+(e.kind==='message'?'messages':(e.kind==='test'?e.key:JSON.stringify(e.target)))).slice(0,24),id=e.to+':'+topic;
 const body={title:'Our Place',owner:e.to,body:e.body,target:e.target,kind:e.kind,deviceOnly:true,subscriptionId:e.subscriptionId,quiet:!!e.quiet,tag:topic,createdAt:this.now(),expires:this.now()+(['daily','invitation'].includes(e.kind)?12*3600000:(e.kind==='message'||e.kind==='echo'?3600000:120000))};
 this.db.prepare(`INSERT INTO push_queue(id,owner,topic,body,due,expires) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=CASE WHEN json_extract(excluded.body,'$.quiet')=1 AND json_extract(push_queue.body,'$.quiet')=0 THEN push_queue.body ELSE excluded.body END,expires=excluded.expires`).run(id,e.to,topic,JSON.stringify(body),this.now()+(e.kind==='test'?5000:300),body.expires);
 }
 scan(actor){const current=this.store.state();
  // Remove stale links and queued alerts when their post or comment is deleted.
  for(const table of ['notification_inbox','push_queue'])for(const row of this.db.prepare('SELECT id,body FROM '+table).all()){const target=JSON.parse(row.body).target;if(target?.post){const post=current.items.find(p=>p.id===target.post);if(!post||(target.comment&&!post.comments?.some(c=>c.id===target.comment)))this.db.prepare('DELETE FROM '+table+' WHERE id=?').run(row.id);}}
for(const e of attentionEvents(this.previous,current,actor))this.enqueue(e);this.previous=current;
  for(const m of this.store.messages())if(m.status==='sent'&&this.mark('message:'+m.id)){
   if(m.author==='Together')continue;
   const recipients=m.author==='Echo'?names:names.filter(n=>n!==m.author);
   for(const to of recipients)this.enqueue({key:'message:'+m.id+':'+to,to,body:m.author==='Echo'?'Echo has replied in your chat.':new RegExp('(^|\\s)@'+to+'\\b','i').test(m.text||'')?m.author+' mentioned you in chat.':m.author+' sent you '+(m.video?'a video.':m.image?'a photo.':'a message.'),kind:m.author==='Echo'?'echo':'message',target:{tab:'chat',message:m.id}});
  }
 }
 async drain(){if(this.busy||this.stopped)return;this.busy=true;try{
  if(this.now()>=this.nextPrune)this.pruneSubscriptions();
  for(const job of this.db.prepare('SELECT owner,topic FROM push_queue WHERE expires<?').all(this.now()))this.audit(job.owner,'','queue-expired',job.topic);
  this.db.prepare('DELETE FROM push_queue WHERE expires<?').run(this.now());
  const jobs=this.db.prepare('SELECT * FROM push_queue WHERE due<=? ORDER BY due LIMIT 10').all(this.now());
  for(const job of jobs){
   if(this.stopped)return;
   const payload=JSON.parse(job.body);
   const subs=this.db.prepare('SELECT p.*,s.expires AS sessionExpires FROM push_subscriptions p LEFT JOIN sessions s ON p.session=s.id WHERE p.owner=?').all(job.owner).filter(s=>!payload.subscriptionId||s.id===payload.subscriptionId);
   let retry=false;
   if(!subs.length)this.audit(job.owner,'','no-subscription',job.topic);
   for(const sub of subs){
    if(this.stopped)return;
    const delivery=digest(sub.id+job.body),seen='delivery:'+delivery;
    if(this.db.prepare('SELECT 1 FROM push_seen WHERE id=?').get(seen))continue;
    if(!sub.sessionExpires||sub.sessionExpires<=this.now()){this.audit(job.owner,sub.id,sub.sessionExpires!=null?'session-expired':'session-revoked',delivery);this.mark(seen);continue;}
    // Do not send a push just to discard it silently on a visible device.
    if(this.deviceVisible(sub.session)){this.audit(job.owner,sub.id,'foreground-skip',delivery);this.mark(seen);continue;}
    try{
     const started=this.now();
     this.db.prepare('INSERT INTO push_delivery_status(id,created) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET created=excluded.created,accepted=NULL,result=NULL,received=NULL WHERE excluded.created>push_delivery_status.created').run(sub.id,payload.createdAt);
     const wire=JSON.stringify({...payload,receiptToken:this.receiptToken(sub,payload,delivery)});
     this.audit(job.owner,sub.id,'send-attempt',delivery,job.attempts);
     await this.send(this.open(sub.body),wire,{vapidDetails:{subject:this.origin,publicKey:this.vapid.publicKey,privateKey:this.vapid.privateKey},TTL:Math.max(1,Math.ceil((job.expires-this.now())/1000)),urgency:payload.quiet?'normal':'high',topic:job.topic,timeout:8000});
     if(this.stopped)return;this.mark(seen);
     this.db.prepare('UPDATE push_delivery_status SET accepted=? WHERE id=? AND created=?').run(this.now(),sub.id,payload.createdAt);
     this.audit(job.owner,sub.id,'provider-accepted',delivery);
     console.info('Push accepted: kind='+(payload.kind||'unknown')+' tag='+job.topic+' device='+sub.id.slice(0,12)+' queue_ms='+Math.max(0,started-(payload.createdAt??started))+' provider_ms='+(this.now()-started));
    }catch(e){
     if(this.stopped)return;const status=Number(e.statusCode)||0;this.audit(job.owner,sub.id,'provider-failed',delivery,status||String(e.code||e.name||'transport-error'));
     if([404,410].includes(status)){this.db.prepare('DELETE FROM push_subscriptions WHERE id=?').run(sub.id);this.audit(job.owner,sub.id,'subscription-invalid',delivery,status);}
     else retry=true;
    }
   }
   if(retry&&job.attempts<6)this.db.prepare('UPDATE push_queue SET attempts=attempts+1,due=? WHERE id=? AND body=?').run(this.now()+Math.min(60000,3000*2**job.attempts),job.id,job.body);
   else {if(retry)this.audit(job.owner,'','retries-exhausted',job.topic);this.db.prepare('DELETE FROM push_queue WHERE id=? AND body=?').run(job.id,job.body);}
  }
  this.db.prepare('DELETE FROM push_presence WHERE updated<?').run(this.now()-86400000);
  this.db.prepare("DELETE FROM push_seen WHERE created<? AND id NOT LIKE 'message:%'").run(this.now()-7*86400000);
  this.db.prepare('DELETE FROM push_audit WHERE at<? OR id NOT IN (SELECT id FROM push_audit ORDER BY id DESC LIMIT 5000)').run(this.now()-30*86400000);
 }finally{this.busy=false;}}
}
