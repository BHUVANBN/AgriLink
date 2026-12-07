// Put the README video together from cards, scene clips and (optional) narration.
//   node assemble.mjs              → out/agrilink-demo.mp4 (narration from out/audio/<id>.mp3 where present)
// Each segment lasts as long as its clip, or longer if its narration needs it (last frame held).
import fs from 'fs';
import { execFileSync } from 'child_process';
import { FFMPEG, probe } from './rec/lib.mjs';

const C = (id, card, secs) => ({ id, card: `out/cards/${card}.png`, secs });
const S = (id) => ({ id, clip: `out/clips/${id}.mp4` });
const SEGMENTS = [
  C('00_title', 'title', 7),
  C('ch01', 'chapter01', 3), S('s01_landing'), S('s02_register'), S('s03_kyc'),
  C('ch02', 'chapter02', 3), S('s04_overview'), S('s05_land'), S('s06_prices'), S('s07_weather'), S('s08_schemes'),
  C('ch03', 'chapter03', 3), S('s09_shop'), S('s10_checkout'), S('s11_groupbuy'), S('s12_orders'),
  C('ch04', 'chapter04', 3), S('s13_propose'), S('s14_sign'),
  C('ch05', 'chapter05', 3), S('s15_supplier'), S('s16_product'), S('s17_orders'), S('s18_engage'),
  C('ch06', 'chapter06', 3), S('s19_kyc'), S('s20_admin'),
  C('architecture', 'architecture', 14), C('outro', 'outro', 7), C('credits', 'credits', 7),
];
const LEAD = 0.4;   // narration starts this long into a segment
const TAIL = 0.8;   // and the picture stays this long after it ends
const FADE = 0.35;
const MAX_SPEED = 2.0; // footage is sped up (up to this) so each scene ends ~1 s after its narration
const SLACK = 0.6;

fs.mkdirSync('out/seg', { recursive: true });
const ff = (args) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const enc = ['-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', '30',
             '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2'];

const list = [];
let total = 0, missing = [];
for (const s of SEGMENTS) {
  const mp3 = `out/audio/${s.id}.mp3`;
  const voice = fs.existsSync(mp3) ? await probe(mp3) : 0;
  if (!voice && !s.id.startsWith('ch') && s.id !== 'credits') missing.push(s.id);
  const raw = s.clip ? await probe(s.clip) : s.secs;
  const speed = s.clip && voice ? Math.min(MAX_SPEED, Math.max(1, raw / (voice + LEAD + TAIL + SLACK))) : 1;
  const base = raw / speed;
  const dur = Math.max(base, voice ? voice + LEAD + TAIL : 0);
  const out = `out/seg/${s.id}.mp4`;
  const video = s.clip
    ? ['-i', s.clip]
    : ['-loop', '1', '-framerate', '30', '-t', String(dur), '-i', s.card];
  const audio = voice ? ['-i', mp3] : ['-f', 'lavfi', '-t', String(dur), '-i', 'anullsrc=r=48000:cl=stereo'];
  const hold = Math.max(0, dur - base);
  const vf = [
    speed > 1.001 ? `setpts=PTS/${speed.toFixed(4)},fps=30` : null,
    s.clip && hold > 0 ? `tpad=stop_mode=clone:stop_duration=${hold.toFixed(3)}` : null,
    'scale=1920:1080,setsar=1',
    s.card ? `fade=t=in:st=0:d=${FADE},fade=t=out:st=${(dur - FADE).toFixed(3)}:d=${FADE}` : null,
  ].filter(Boolean).join(',');
  const af = voice ? `adelay=${LEAD * 1000}|${LEAD * 1000},apad,atrim=0:${dur.toFixed(3)}` : `atrim=0:${dur.toFixed(3)}`;
  ff([...video, ...audio, '-filter_complex', `[0:v]${vf}[v];[1:a]${af}[a]`, '-map', '[v]', '-map', '[a]', '-t', dur.toFixed(3), ...enc, out]);
  list.push(`file '${process.cwd()}/${out}'`);
  total += dur;
  console.log(`${s.id.padEnd(14)} ${dur.toFixed(1).padStart(6)} s${voice ? `  (voice ${voice.toFixed(1)} s${speed > 1.001 ? `, footage ×${speed.toFixed(2)}` : ''}${s.clip && hold > 0.05 ? `, held ${hold.toFixed(1)} s` : ''})` : ''}`);
}
fs.writeFileSync('out/seg/list.txt', list.join('\n') + '\n');
ff(['-f', 'concat', '-safe', '0', '-i', 'out/seg/list.txt', '-c', 'copy', '-movflags', '+faststart', 'out/agrilink-demo.mp4']);
console.log(`\nout/agrilink-demo.mp4  ${(total / 60).toFixed(1)} min`);
if (missing.length) console.log(`no narration yet for: ${missing.join(' ')}`);
