import test from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../store.mjs';
import {createApp} from '../server.mjs';

test('the widget path gives only Safy\'s online state and last-seen time, and only at the secret path', async t => {
 const key = 'w'.repeat(40);
 process.env.WIDGET_SEEN_KEY = key;
 const store = new Store(':memory:');
 const server = createApp({store, origin: 'http://localhost', secret: 'widget-tests-secret-at-least-thirty-two-characters', testing: true});
 await new Promise(r => server.listen(0, '127.0.0.1', r));
 t.after(async () => { delete process.env.WIDGET_SEEN_KEY; await new Promise(r => server.close(r)); store.close(); });
 const base = 'http://127.0.0.1:' + server.address().port;

 const wrong = await fetch(base + '/api/widget/' + 'x'.repeat(40));
 assert.notEqual(wrong.status, 200);

 const empty = await (await fetch(base + '/api/widget/' + key)).json();
 assert.deepEqual(Object.keys(empty).sort(), ['lastSeen', 'online', 'serverNow']);
 assert.equal(empty.online, false);
 assert.equal(empty.lastSeen, null);

 const at = Date.now() - 600000;
 store.db.prepare('INSERT INTO push_presence(client,owner,session,visible,updated) VALUES(?,?,?,?,?)').run('safy-client-0000000001', 'Safy', 's1', 0, at);
 store.db.prepare('INSERT INTO push_presence(client,owner,session,visible,updated) VALUES(?,?,?,?,?)').run('mahm-client-0000000001', 'Mahmoud', 's2', 0, Date.now());
 const seen = await (await fetch(base + '/api/widget/' + key)).json();
 assert.equal(seen.online, false);
 assert.equal(seen.lastSeen, at);
});
