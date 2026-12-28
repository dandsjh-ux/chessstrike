// Records every line in js/lines.js with OpenRouter's free Fish Audio S3 Pro voice. Clips that exist are skipped.
// Usage: set OPENROUTER_API_KEY, then   node tools/gen-audio.mjs [ids]     (ids remake just those clips)
// Also writes js/timings.js: when each word is spoken, so that the subtitles follow the voice.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { LINES, VOICES } from '../js/lines.js';

const run = promisify(execFile), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'audio'), TIMES = path.join(ROOT, 'js', 'timings.js');
fs.mkdirSync(OUT, { recursive: true });
const key = process.env.OPENROUTER_API_KEY;
if (!key) throw new Error('OPENROUTER_API_KEY not set');
const only = process.argv.slice(2);
const times = fs.existsSync(TIMES) ? JSON.parse(fs.readFileSync(TIMES, 'utf8').replace(/^export default /, '').replace(/;\s*$/, '')) : {};
const jobs = Object.entries(LINES).filter(([id]) => only.length ? only.includes(id) : !fs.existsSync(path.join(OUT, id + '.mp3')));
console.log(jobs.length, 'clips to make');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let next = 0; // the free tier allows 20 requests a minute
async function slot() { const at = Math.max(Date.now(), next); next = at + 3100; await sleep(at - Date.now()); }

async function tts(l) {
  for (let a = 0; a < 7; a++) {
    try {
      await slot();
      const r = await fetch('https://openrouter.ai/api/v1/audio/speech', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ model: 'fish-audio/s3-pro:free', voice: VOICES[l.v], input: l.t, response_format: 'mp3', timestamp_granularities: ['word'] }),
      });
      if (r.ok) { const j = await r.json(); if (j.audio?.length > 3000) return j; console.log('empty'); }
      else { const m = (await r.text()).slice(0, 200); console.log('retry', r.status, m); if (r.status === 401 || r.status === 402 || /per-day/.test(m)) throw new Error('STOP ' + m); }
    } catch (e) { if (/^STOP/.test(e.message)) throw e; console.log('error', e.message); }
    await sleep(4000 * (a + 1));
  }
  throw new Error('gave up');
}
const failed = []; let stop = false;
await Promise.all([0, 1, 2, 3, 4].map(async () => {
  while (jobs.length && !stop) {
    const [id, l] = jobs.shift();
    try {
      const j = await tts(l), tmp = path.join(OUT, id + '.raw.mp3');
      fs.writeFileSync(tmp, Buffer.from(j.audio, 'base64'));
      const radio = l.radio ? 'highpass=f=320,lowpass=f=3600,acompressor=threshold=-20dB:ratio=5:makeup=4,' : '';
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-af', radio + 'loudnorm=I=-17:TP=-1.5,apad=pad_dur=0.12', '-ar', '32000', '-ac', '1', '-b:a', '56k', path.join(OUT, id + '.mp3')]);
      fs.unlinkSync(tmp);
      times[id] = (j.words || []).map(w => [w.text, +w.start.toFixed(2), +w.end.toFixed(2)]);
      fs.writeFileSync(TIMES, 'export default ' + JSON.stringify(times).replace(/\],"/g, '],\n"') + ';\n');
      console.log('ok', id);
    } catch (e) { failed.push(id); console.log('FAILED', id, e.message); if (/^STOP/.test(e.message)) stop = true; }
  }
}));
console.log('done. failed:', failed.join(' ') || 'none');
