import {execFile} from 'node:child_process';
import {mkdtemp,writeFile,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
// Some phones save videos as VP9 or AV1 inside an MP4 (often reels downloaded from Instagram or YouTube).
// iPhones cannot play those, so the server turns them into H.264, which every phone plays.
// H.264 and HEVC (iPhone camera) videos are kept exactly as they were sent.
export const FFMPEG=join(dirname(fileURLToPath(import.meta.url)),'backup-bin','ffmpeg');
const PLAYS_EVERYWHERE=new Set(['avc1','avc3','hvc1','hev1']);
export function videoCodec(bytes){
 function boxes(start,end){const out=[];for(let p=start;p+8<=end;){let n=bytes.readUInt32BE(p),h=8;if(n===1){if(p+16>end)return [];n=Number(bytes.readBigUInt64BE(p+8));h=16;}if(n===0)n=end-p;if(!Number.isSafeInteger(n)||n<h||p+n>end)return [];out.push({type:bytes.toString('ascii',p+4,p+8),start:p+h,end:p+n});p+=n;}return out;}
 const pick=(list,type)=>list.filter(b=>b.type===type);
 const moov=pick(boxes(0,bytes.length),'moov')[0];if(!moov)return null;
 for(const trak of pick(boxes(moov.start,moov.end),'trak'))for(const mdia of pick(boxes(trak.start,trak.end),'mdia')){
  const inner=boxes(mdia.start,mdia.end),hdlr=pick(inner,'hdlr')[0];
  if(!hdlr||hdlr.end-hdlr.start<12||bytes.toString('ascii',hdlr.start+8,hdlr.start+12)!=='vide')continue;
  for(const minf of pick(inner,'minf'))for(const stbl of pick(boxes(minf.start,minf.end),'stbl'))for(const stsd of pick(boxes(stbl.start,stbl.end),'stsd'))if(stsd.end-stsd.start>=16)return bytes.toString('ascii',stsd.start+12,stsd.start+16);
 }
 return null;
}
export const needsConversion=bytes=>{const c=videoCodec(bytes);return !!c&&!PLAYS_EVERYWHERE.has(c);};
let queue=Promise.resolve();
// One conversion at a time keeps memory low on the small server.
export function toH264(bytes,{ffmpeg=FFMPEG,timeout=240000}={}){
 const job=queue.then(async()=>{
  await access(ffmpeg);
  const work=await mkdtemp(join(tmpdir(),'video-'));
  try{
   const input=join(work,'in.mp4'),output=join(work,'out.mp4');await writeFile(input,bytes);
   await new Promise((resolve,reject)=>execFile(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',input,'-map','0:v:0','-map','0:a:0?','-vf',"scale='min(720,iw)':-2",'-c:v','libx264','-preset','veryfast','-crf','24','-pix_fmt','yuv420p','-threads','1','-c:a','aac','-b:a','128k','-ac','2','-movflags','+faststart',output],{timeout,maxBuffer:1024*1024},e=>e?reject(e):resolve()));
   const out=await readFile(output);if(videoCodec(out)!=='avc1')throw Error('Conversion did not produce H.264.');return out;
  }finally{await rm(work,{recursive:true,force:true});}
 });
 queue=job.catch(()=>{});return job;
}
