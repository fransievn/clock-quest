// Prints a per-20ms picture of a clip: V = voiced/vowel-like (loud, low zero-crossing), F = fricative-like (noisy), . = quiet
import { execFileSync } from 'node:child_process';
for (const f of process.argv.slice(2)) {
  const pcm = execFileSync('ffmpeg', ['-loglevel','error','-i',f,'-ar','16000','-ac','1','-f','s16le','-'], {maxBuffer: 1<<28});
  const n = pcm.length >> 1, fr = 320; let out = '', peak = 0;
  const frames = [];
  for (let i = 0; i + fr <= n; i += fr) {
    let e = 0, z = 0, prev = 0;
    for (let j = 0; j < fr; j++) { const s = pcm.readInt16LE((i + j) * 2); e += s * s; if (j && (s >= 0) !== (prev >= 0)) z++; prev = s; }
    const rms = Math.sqrt(e / fr); peak = Math.max(peak, rms); frames.push([rms, z / fr]);
  }
  for (const [rms, z] of frames) { const db = 20 * Math.log10((rms + 1) / peak); out += db < -30 ? '.' : z > 0.25 ? 'F' : db < -18 ? 'v' : 'V'; }
  console.log(f.split('/').slice(-2).join('/'), `(${(n/16000).toFixed(2)}s)`); console.log('  ' + out);
}
