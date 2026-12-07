// Dump visible interactive elements of pages, per user: node rec/probe.mjs '{"mahadevappa":["/path"]}'
import { launch, newSession, apiLogin, WEB } from './lib.mjs';
const plan = JSON.parse(process.argv[2]);
const browser = await launch();
for (const [who, paths] of Object.entries(plan)) {
  const { ctx, page } = await newSession(browser);
  if (who !== 'public') await apiLogin(ctx, `${who}@agrilink.test`);
  for (const p of paths) {
    await page.goto(WEB + p, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(3000);
    const items = await page.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      return [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button]')].filter(vis).map((e) => {
        const t = e.tagName.toLowerCase();
        if (t === 'select') return `select[${e.name||''}] opts=${[...e.options].slice(0, 6).map((o) => o.text.trim()).join('|')}${e.options.length > 6 ? `…(${e.options.length})` : ''}`;
        if (t === 'input' || t === 'textarea') return `${t}[${e.type}] ph="${e.placeholder}" name=${e.name}`;
        if (t === 'a') return `a(${e.getAttribute('href')}) "${e.innerText.trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
        return `btn "${(e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50)}"`;
      });
    });
    const uniq = [...new Set(items)].filter((s) => !/^a\(\/dashboard\/(farmer|supplier|admin)(\/[a-z-]+)?\) "[A-Z .&]+"$/.test(s));
    console.log(`\n## ${who} ${p}\n` + uniq.join('\n'));
  }
  await ctx.close();
}
await browser.close();
