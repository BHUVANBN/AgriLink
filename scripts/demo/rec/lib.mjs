// Recording helpers: CDP screencast → frames → ffmpeg clip, with a visible
// animated cursor, human-paced typing and "off-air" sections that cut waits.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
export const FFMPEG = require('ffmpeg-static');
export const FFPROBE = require('ffprobe-static').path;
export const probe = (f) => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
export const W = 1920, H = 1080;
export const WEB = 'http://localhost:3000';
export const API = 'http://localhost:8080';
import { PASSWORD } from '../local.mjs';
export { PASSWORD };
export const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../out/clips');
fs.mkdirSync(OUT, { recursive: true });

// Injected into every page: fake cursor + click ripple + optional blur rules.
const OVERLAY = `
(() => {
  if (window.__rec) return; window.__rec = true;
  const add = () => {
    const st = document.createElement('style');
    st.textContent = \`
      #__cur{position:fixed;left:0;top:0;width:30px;height:30px;z-index:2147483647;pointer-events:none;
        transform:translate(var(--x,960px),var(--y,540px));transition:transform var(--t,0ms) cubic-bezier(.45,.05,.25,1);
        filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
      .__rip{position:fixed;z-index:2147483646;pointer-events:none;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;
        border:3px solid rgba(234,88,12,.9);background:rgba(234,88,12,.18);animation:__rip .6s ease-out forwards}
      @keyframes __rip{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
      nextjs-portal{display:none!important}
      .__blur{filter:blur(7px)!important}
      html{scroll-behavior:auto!important}
    \`;
    document.documentElement.appendChild(st);
    const c = document.createElement('div'); c.id = '__cur';
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2L16 21l-3 1.3-3.4-6.8L5 19z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    const last = sessionStorage.getItem('__curpos');
    if (last) { const [x, y] = JSON.parse(last); c.style.setProperty('--x', x + 'px'); c.style.setProperty('--y', y + 'px'); }
    // Blur any element whose own text matches a hidden pattern (personal data)
    const pats = JSON.parse(sessionStorage.getItem('__blur') || '[]');
    if (pats.length) {
      const scan = () => document.querySelectorAll('body *').forEach((el) => {
        if (el.children.length === 0 && pats.some((p) => (el.textContent || '').includes(p))) {
          const card = el.closest('[data-blur-card], .card, li, tr, article') || el; card.classList.add('__blur');
        }
      });
      new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
      scan();
    }
  };
  if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
})();`;

export async function launch() {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none'],
  });
  return browser;
}

export async function newSession(browser, { blur = [] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  await ctx.addInitScript(OVERLAY);
  if (blur.length) await ctx.addInitScript(`sessionStorage.setItem('__blur', ${JSON.stringify(JSON.stringify(blur))})`);
  const page = await ctx.newPage();
  page.setDefaultTimeout(90_000);
  return { ctx, page, rec: new Recorder(page) };
}

const dbg = (...a) => process.env.RECDEBUG && console.log('  ·', new Date().toISOString().slice(14, 19), ...a);

export class Recorder {
  constructor(page) { this.page = page; this.x = W / 2; this.y = H / 2; this.frames = []; this.on = false; this.cuts = []; }

  async start(name) {
    dbg('start', name);
    this.name = name; this.dir = path.join(OUT, name); fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true });
    this.frames = []; this.cuts = []; this.n = 0;
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', async (f) => {
      this.cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      if (!this.on) return;
      const file = path.join(this.dir, `f${String(this.n++).padStart(6, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
      this.frames.push({ file, t: f.metadata.timestamp });
    });
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
    this.on = true; this.t0 = Date.now() / 1000;
    await this.page.waitForTimeout(300);
  }

  /** Run fn without recording; the clip jumps straight past it. */
  async offAir(fn) {
    this.on = false; this.cuts.push(this.frames.length);
    try { return await fn(); } finally { this.on = true; await this.hold(250); }
  }

  /** Keep the current picture on screen (screencast sends frames only on change). */
  async hold(ms) { await this.page.waitForTimeout(ms); this.frames.push({ file: this.frames.at(-1)?.file, t: Date.now() / 1000, hold: true }); }

  async stop() {
    dbg('stop', this.frames.length, 'frames');
    await this.hold(400);
    this.on = false;
    await this.cdp.send('Page.stopScreencast').catch(() => {});
    // concat list with real durations; frames right before an off-air cut get 1/30 s
    const fr = this.frames.filter((f) => f.file);
    const cut = new Set(this.cuts.map((i) => i - 1));
    let list = '';
    for (let i = 0; i < fr.length; i++) {
      const next = fr[i + 1];
      let dur = next ? Math.max(0, next.t - fr[i].t) : 0.5;
      if (cut.has(this.frames.indexOf(fr[i])) || dur > 8) dur = Math.min(dur, 1 / 30);
      list += `file '${fr[i].file}'\nduration ${dur.toFixed(4)}\n`;
    }
    list += `file '${fr.at(-1).file}'\n`;
    const listFile = path.join(this.dir, 'list.txt');
    fs.writeFileSync(listFile, list);
    const mp4 = path.join(OUT, `${this.name}.mp4`);
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
      '-vf', `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', mp4]);
    fs.rmSync(this.dir, { recursive: true, force: true });
    const secs = probe(mp4);
    console.log(`clip ${this.name}: ${secs.toFixed(1)} s`);
    return { mp4, secs };
  }

  // ── cursor + input ──
  async cursorTo(x, y, ms = 700) {
    const p = this.page;
    await p.evaluate(([x, y, ms]) => {
      const c = document.getElementById('__cur'); if (!c) return;
      c.style.setProperty('--t', ms + 'ms'); c.style.setProperty('--x', x + 'px'); c.style.setProperty('--y', y + 'px');
      sessionStorage.setItem('__curpos', JSON.stringify([x, y]));
    }, [x, y, ms]).catch(() => {});
    await p.mouse.move(x, y, { steps: Math.max(2, Math.round(ms / 40)) });
    this.x = x; this.y = y;
    await p.waitForTimeout(ms * 0.3);
  }

  async box(target, tries = 0) {
    const loc = typeof target === 'string' ? this.page.locator(target).first() : target;
    await loc.waitFor({ state: 'visible' });
    const b = await loc.boundingBox();
    if (!b) throw new Error(`no box for ${target}`);
    // Off screen → smooth-scroll it toward the middle (never loop: fixed elements don't move)
    if ((b.y < 0 || b.y + b.height > H) && tries < 2) {
      await this.scrollBy(b.y - H / 2 + b.height / 2);
      return this.box(target, tries + 1);
    }
    if (b.y < 0 || b.y + b.height > H) { await loc.scrollIntoViewIfNeeded().catch(() => {}); return { loc, b: (await loc.boundingBox()) ?? b }; }
    return { loc, b };
  }

  async hover(target, ms = 700) {
    dbg('hover', String(target).slice(0, 90));
    const { loc, b } = await this.box(target);
    await this.cursorTo(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2), ms);
    return loc;
  }

  async click(target, { ms = 700, after = 500 } = {}) {
    const loc = await this.hover(target, ms);
    await this.page.evaluate(([x, y]) => {
      const r = document.createElement('div'); r.className = '__rip'; r.style.left = x + 'px'; r.style.top = y + 'px';
      document.documentElement.appendChild(r); setTimeout(() => r.remove(), 700);
    }, [this.x, this.y]).catch(() => {});
    await this.page.mouse.down(); await this.page.waitForTimeout(70); await this.page.mouse.up();
    await this.page.waitForTimeout(after);
    return loc;
  }

  async type(target, text, { delay = 55, clear = true } = {}) {
    const loc = await this.click(target, { after: 150 });
    if (clear) await loc.press('Control+A');  // typing replaces the selection (safe for clamped number inputs)
    await loc.pressSequentially(text, { delay });
    await this.page.waitForTimeout(250);
  }

  async select(target, value) {
    const loc = typeof target === 'string' ? this.page.locator(target).first() : target;
    await this.hover(loc);
    await this.page.evaluate(([x, y]) => {
      const r = document.createElement('div'); r.className = '__rip'; r.style.left = x + 'px'; r.style.top = y + 'px';
      document.documentElement.appendChild(r); setTimeout(() => r.remove(), 700);
    }, [this.x, this.y]).catch(() => {});
    await this.page.waitForTimeout(250);
    await loc.selectOption(value);
    await this.page.waitForTimeout(900);
  }

  /** Smooth scroll by dy pixels (positive = down). */
  async scrollBy(dy, ms) {
    dbg('scroll', dy);
    const steps = Math.max(8, Math.round(Math.abs(dy) / 18));
    ms = ms ?? Math.min(2200, 300 + Math.abs(dy) * 1.1);
    for (let i = 0; i < steps; i++) {
      await this.page.mouse.wheel(0, dy / steps);
      await this.page.waitForTimeout(ms / steps);
    }
    await this.page.waitForTimeout(250);
  }

  async scrollTop() { await this.page.evaluate(() => window.scrollTo({ top: 0 })); await this.page.waitForTimeout(300); }

  async goto(url, { settle = 1500, waitFor } = {}) {
    dbg('goto', url);
    await this.page.goto(url.startsWith('http') ? url : WEB + url, { waitUntil: 'networkidle', timeout: 90_000 }).catch(() => {});
    if (waitFor) await this.page.locator(waitFor).first().waitFor({ state: 'visible', timeout: 60_000 }).catch(() => {});
    await this.page.waitForTimeout(settle);
  }
}

/** Log in through the API (off camera) so scenes start already signed in. */
export async function apiLogin(ctx, email, password = PASSWORD) {
  const r = await ctx.request.post(`${API}/auth/login`, { data: { email, password }, headers: { Origin: WEB } });
  if (!r.ok()) throw new Error(`login ${email}: ${r.status()} ${await r.text()}`);
  return r.json();
}
