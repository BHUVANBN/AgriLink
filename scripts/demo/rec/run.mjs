// node rec/run.mjs <scene-id-prefix>...   e.g. node rec/run.mjs s01 s02
import S from './scenes.mjs';
import { launch } from './lib.mjs';
const want = process.argv.slice(2);
const ids = Object.keys(S).filter((id) => want.some((w) => id === w || id.startsWith(w + '_')));
if (!ids.length) { console.error('no scenes match', want, Object.keys(S)); process.exit(1); }
const browser = await launch();
let failed = 0;
for (const id of ids) {
  const t = Date.now();
  try { await S[id](browser); console.log(`✓ ${id} (${((Date.now() - t) / 1000).toFixed(0)} s wall)`); }
  catch (e) {
    failed++;
    console.log(`✗ ${id}: ${e.message.split('\n')[0]}`);
    for (const ctx of browser.contexts()) for (const p of ctx.pages()) await p.screenshot({ path: `out/fail-${id}.png` }).catch(() => {});
  }
  for (const ctx of browser.contexts()) await ctx.close().catch(() => {});
}
await browser.close();
process.exit(failed ? 1 : 0);
