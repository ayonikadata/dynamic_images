// Local visual preview: renders sample MEDDPICC scorecards to PNG files using the same
// builder the Edge function uses. Run: `npm run preview`. No Vercel login required.
import { writeFileSync } from 'node:fs';
import { ImageResponse } from '@vercel/og';
import { buildScorecard, parseQuery } from '../lib/scorecard.js';

const samples = {
  // Replicates ~/Desktop/MEDDPICC.png exactly (2 captured -> score 2/8).
  reference:
    'm=captured&e=suggested&dc=stale&dp=gap&pp=gap&ip=captured&ch=suggested&co=suggested&score=2',
  // Exercises all four states.
  allstates: 'm=captured&e=suggested&dc=stale&dp=gap&pp=captured&ip=suggested&ch=stale&co=gap',
  // The 2-state mapping we ship from opportunities_enriched (captured/gap only).
  twostate: 'm=captured&e=captured&dc=captured&dp=gap&pp=captured&ip=captured&ch=captured&co=gap',
};

const outDir = process.env.OUT_DIR || '/tmp';
for (const [name, qs] of Object.entries(samples)) {
  const opts = parseQuery(new URLSearchParams(qs));
  const res = new ImageResponse(buildScorecard(opts), { width: opts.width, height: opts.height });
  const buf = Buffer.from(await res.arrayBuffer());
  const out = `${outDir}/meddpicc-${name}.png`;
  writeFileSync(out, buf);
  console.log('wrote', out, `(${buf.length} bytes)`, `score ${opts.score}/${opts.total}`);
}
