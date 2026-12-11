import {readdirSync,statSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {storageHealth} from './storage-health.mjs';
// Runs once at startup, before any backup starts: removes leftovers from backups that were cut off
// (temporary copies, restic work folders) and folds the SQLite write-ahead log back into the database.
// Saved backups (*.opbackup) and the database itself are never touched.
const sizeOf=p=>{try{const s=statSync(p);if(!s.isDirectory())return s.size;let n=0;for(const e of readdirSync(p))n+=sizeOf(join(p,e));return n;}catch{return 0;}};
export function tidyDisk(store,dataDir){
 const recovery=join(dataDir,'recovery'),removed=[],kept=[];
 if(existsSync(recovery))for(const name of readdirSync(recovery)){
  const p=join(recovery,name),size=sizeOf(p);
  if(/\.tmp$/.test(name)||/^\.restic-/.test(name)){rmSync(p,{recursive:true,force:true});removed.push({name,size});}
  else kept.push({name,size});
 }
 const wal=store.path+'-wal',walBefore=sizeOf(wal);
 try{store.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');}catch{}
 const report={event:'disk_tidy',removed,kept,walBefore,walAfter:sizeOf(wal),dataDir:readdirSync(dataDir).map(n=>({name:n,size:sizeOf(join(dataDir,n))})),...storageHealth(store)};
 console.info(JSON.stringify(report));return report;
}
