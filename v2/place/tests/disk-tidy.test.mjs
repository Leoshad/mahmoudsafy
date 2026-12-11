import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {Store} from '../store.mjs';import {tidyDisk} from '../disk-tidy.mjs';
test('startup tidy removes cut-off backup leftovers and keeps real backups and the database',()=>{
 const dir=mkdtempSync(join(tmpdir(),'tidy-')),rec=join(dir,'recovery');mkdirSync(rec);
 writeFileSync(join(rec,'recovery-1-a.opbackup'),'keep');writeFileSync(join(rec,'recovery-2-b.sqlite.tmp'),'x'.repeat(1000));writeFileSync(join(rec,'recovery-2-b.tmp'),'y');
 mkdirSync(join(rec,'.restic-abc'));writeFileSync(join(rec,'.restic-abc','source.sqlite'),'z'.repeat(500));
 const store=new Store(join(dir,'our-place.sqlite'));store.message({id:'m',author:'Mahmoud',text:'hi',status:'sent'});
 const r=tidyDisk(store,dir);
 assert.ok(existsSync(join(rec,'recovery-1-a.opbackup')));assert.ok(!existsSync(join(rec,'recovery-2-b.sqlite.tmp')));assert.ok(!existsSync(join(rec,'.restic-abc')));
 assert.equal(r.removed.length,3);assert.equal(store.db.prepare('SELECT count(*) n FROM messages').get().n,1);
});
