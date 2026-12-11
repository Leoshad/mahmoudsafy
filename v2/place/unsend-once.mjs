// One-time removal Mahmoud asked for on 11 Dec 2026: the video message he had just sent, gone completely,
// as if never sent. Matches only his own video message sent between 11:30 and 12:00 Riyadh that day.
export function unsendOnce(store){
 const m=store.db.prepare("SELECT id,video FROM messages WHERE author='Mahmoud' AND video IS NOT NULL AND createdAt>='2026-12-11T08:30:00.000Z' AND createdAt<'2026-12-11T09:00:00.000Z' ORDER BY createdAt DESC LIMIT 1").get();
 if(!m)return null;
 store.db.prepare('DELETE FROM message_deliveries WHERE message=?').run(m.id);
 store.db.prepare('DELETE FROM message_reads WHERE message=?').run(m.id);
 store.db.prepare('DELETE FROM messages WHERE id=?').run(m.id);
 try{store.db.prepare('UPDATE chat_videos SET bytes=NULL,poster=NULL,deleted=1 WHERE id=?').run(m.video);}catch{}
 console.info(JSON.stringify({event:'unsend_once',message:m.id}));return m.id;
}
