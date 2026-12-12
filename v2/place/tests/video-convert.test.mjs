import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {videoCodec,needsConversion,toH264} from '../video-convert.mjs';
const sample=new URL('./fixtures/vp9-sample.mp4',import.meta.url);
test('VP9 videos are spotted; iPhone-friendly codecs are left alone',()=>{
 const vp9=readFileSync(sample);assert.equal(videoCodec(vp9),'vp09');assert.equal(needsConversion(vp9),true);
});
const ff=process.env.FFMPEG_TEST_BIN;
test('a VP9 video becomes H.264',{skip:!ff||!existsSync(ff)},async()=>{
 const out=await toH264(readFileSync(sample),{ffmpeg:ff});assert.equal(videoCodec(out),'avc1');assert.equal(needsConversion(out),false);
});
