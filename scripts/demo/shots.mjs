import { chromium } from 'playwright-core';
import { PASSWORD } from './local.mjs';
const OUT='/home/batman/Projects/AgriLink/scripts/demo/out/shots';
const B='http://localhost:3000';
const plan = JSON.parse(process.argv[2]);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args:['--disable-gpu'] });
for (const [who, paths] of Object.entries(plan)) {
  const ctx = await browser.newContext({ viewport:{width:1600,height:900}, deviceScaleFactor:1 });
  const page = await ctx.newPage();
  const errs=[]; page.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,160)); });
  if (who!=='public') {
    await page.goto(B+'/auth/login'); await page.fill('input[type=email]', `${who}@agrilink.test`);
    await page.fill('input[type=password]',PASSWORD); await page.click('button[type=submit]');
    await page.waitForURL(u=>!u.pathname.startsWith('/auth'),{timeout:60000});
  }
  for (const p of paths) {
    await page.goto(B+p,{waitUntil:'networkidle',timeout:90000}).catch(e=>console.log('goto',p,e.message.slice(0,80)));
    await page.waitForTimeout(4000);
    const name=`${who}_${p.replace(/[\/\[\]]/g,'_')}.png`;
    await page.screenshot({path:`${OUT}/${name}`, fullPage:false});
    console.log('shot', name, errs.length? 'ERR:'+errs.splice(0).join(' | ') : '');
  }
  await ctx.close();
}
await browser.close();
