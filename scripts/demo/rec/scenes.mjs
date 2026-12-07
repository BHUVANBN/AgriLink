// Every scene of the README walkthrough. Each records one clip (out/clips/<id>.mp4).
//   node rec/run.mjs s01 s02 ...
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { newSession, apiLogin, WEB, PASSWORD } from './lib.mjs';
import { client } from '../env.mjs';

const require = createRequire(import.meta.url);
const bcrypt = require('bcryptjs');
const DEMO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
import { BLUR } from '../local.mjs';
const NEW_FARMER = { name: 'Siddaraju K', email: 'siddaraju@agrilink.test', phone: '9845100111' };
const OTP = '482913';

const S = {};
export default S;

// ── Public site ──────────────────────────────────────────────
S.s01_landing = async (browser) => {
  const { page, rec } = await newSession(browser);
  await rec.goto('/', { settle: 2500 });
  await rec.start('s01_landing');
  await rec.hold(2500);
  await rec.cursorTo(700, 560, 900);
  await rec.scrollBy(900); await rec.hold(2500);           // features
  await rec.hover(page.getByText('Blockchain Land Integration').first());
  await rec.hover(page.getByText('AI Crop Price Prediction').first());
  await rec.hover(page.getByText('Smart Equipment Marketplace').first());
  await rec.hover(page.getByText('Govt. Scheme Discovery').first());
  await rec.hold(800);
  await rec.scrollBy(800); await rec.hold(2500);           // how it works
  await rec.scrollTop(); await rec.hold(600);
  await rec.click(page.getByRole('link', { name: 'Marketplace' }).first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(2000);
  await rec.scrollBy(700); await rec.hold(2500);
  await rec.scrollBy(700); await rec.hold(2000);
  return rec.stop();
};

// ── A new farmer joins ──────────────────────────────────────
S.s02_register = async (browser) => {
  const { page, rec } = await newSession(browser);
  await rec.goto('/auth/register', { settle: 2000 });
  await rec.start('s02_register');
  await rec.hold(1500);
  await rec.hover(page.getByText('Register as a Farmer').first(), 900); await rec.hold(800);
  await rec.click(page.getByRole('link', { name: /Register as Farmer/i }).or(page.getByRole('button', { name: /Register as Farmer/i })).first());
  await page.waitForLoadState('networkidle'); await rec.hold(1000);
  await rec.type(page.getByPlaceholder('Ramesh Kumar'), NEW_FARMER.name);
  await rec.type(page.getByPlaceholder('ramesh.kumar@example.in'), NEW_FARMER.email);
  await rec.type(page.getByPlaceholder('+91 98765 43210'), NEW_FARMER.phone);
  await rec.type(page.locator('input[type=password]').first(), PASSWORD, { delay: 70 });
  await rec.click(page.locator('button[type=submit]').first(), { after: 300 });
  await page.getByPlaceholder('000000').waitFor();
  // The OTP really was emailed; for the recording we set a known one (as the test suite does)
  await rec.offAir(async () => {
    const auth = await client('auth', 'DATABASE_URL_AUTH');
    await auth.user.update({ where: { email: NEW_FARMER.email }, data: { emailOtpHash: await bcrypt.hash(OTP, 10) } });
    await auth.$disconnect();
  });
  await rec.hold(1800);
  await rec.type(page.getByPlaceholder('000000'), OTP, { delay: 160 });
  await rec.click(page.locator('button[type=submit]').first(), { after: 300 });
  await page.waitForURL(/\/auth\/login/, { timeout: 30_000 }); await rec.hold(1200);
  await rec.type(page.locator('input[type=email]'), NEW_FARMER.email);
  await rec.type(page.locator('input[type=password]'), PASSWORD, { delay: 70 });
  await rec.click(page.locator('button[type=submit]').first(), { after: 300 });
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 60_000 });
  await page.waitForLoadState('networkidle'); await rec.hold(3500);
  return rec.stop();
};

S.s03_kyc = async (browser) => {
  const { ctx, page, rec } = await newSession(browser);
  await apiLogin(ctx, NEW_FARMER.email);
  await rec.goto('/dashboard/farmer/kyc', { settle: 2500 });
  await rec.start('s03_kyc');
  await rec.hold(2500);
  const inputs = page.locator('input[type=file]');
  // Aadhaar
  await rec.click(page.getByText(/Aadhaar/i).filter({ visible: true }).nth(1), { after: 200 });
  await inputs.nth(0).setInputFiles(path.join(DEMO, 'out/kyc/aadhaar.png'));
  await page.getByText(/Aadhaar uploaded and verified/i).first().waitFor({ timeout: 120_000 });
  await rec.hold(3500);
  // RTC
  await rec.click(page.getByText(/RTC/).filter({ visible: true }).nth(1), { after: 200 });
  await inputs.nth(1).setInputFiles(path.join(DEMO, 'out/kyc/rtc.png'));
  await page.getByText(/RTC uploaded and verified/i).first().waitFor({ timeout: 120_000 });
  await rec.hold(3500);
  await rec.scrollBy(500); await rec.hold(3000);
  await rec.click(page.getByRole('button', { name: /Submit KYC/i }), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(4500);
  await rec.scrollTop(); await rec.hold(3000);
  return rec.stop();
};

// ── Farmer: Mahadevappa Gowda, Bilikere (Hunsur taluk) ───────
const farmer = async (browser, url, opts) => {
  const s = await newSession(browser);
  await apiLogin(s.ctx, 'mahadevappa@agrilink.test');
  await s.rec.goto(url, { settle: 3000, ...opts });
  return s;
};

S.s04_overview = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer');
  await rec.start('s04_overview');
  await rec.hold(3000);
  await rec.hover(page.getByText('RTC Mapping').first()); await rec.hold(600);
  await rec.hover(page.getByText('Incentive Match').first()); await rec.hold(600);
  await rec.hover(page.getByText('Marketplace', { exact: true }).last()); await rec.hold(800);
  await rec.scrollBy(520); await rec.hold(3500);
  await rec.hover(page.locator('.leaflet-container').first(), 900); await rec.hold(2500);
  await rec.scrollBy(600); await rec.hold(3000);
  await rec.scrollTop(); await rec.hold(1000);
  await rec.click(page.locator('a[href="/dashboard/notifications"]').first(), { after: 400 });
  await page.waitForLoadState('networkidle'); await rec.hold(4000);
  return rec.stop();
};

S.s05_land = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/land', { settle: 4000 });
  await rec.start('s05_land');
  await rec.hold(2500);
  await rec.scrollBy(380); await rec.hold(3000);
  await rec.hover(page.getByText(/Survey Number/i).first()); await rec.hold(1200);
  await rec.hover(page.getByText(/Calculated Area/i).first()); await rec.hold(1200);
  const frame = page.frameLocator('iframe').first();
  const map = page.locator('iframe').first();
  await rec.hover(map, 900); await rec.hold(1000);
  for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -300); await page.waitForTimeout(900); }
  await rec.hold(2500);
  await rec.click(page.getByRole('link', { name: /Integration/i }).or(page.getByText('INTEGRATION', { exact: true })).first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(2500);
  await rec.scrollBy(450); await rec.hold(3500);
  return rec.stop();
};

S.s06_prices = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/prices');
  await rec.start('s06_prices');
  await rec.hold(2000);
  const sel = page.locator('select');
  await rec.select(sel.nth(0), { label: 'Oil seeds' });
  await rec.select(sel.nth(1), { label: 'Groundnut' });
  await rec.select(sel.nth(2), { label: 'Mysore' });
  await rec.hover(sel.nth(3)); await rec.hold(700);   // market is optional: district average
  await rec.click(page.getByRole('button', { name: /show prices/i }), { after: 300 });
  await page.getByText(/AI Prediction/i).first().waitFor({ timeout: 60_000 });
  await rec.hold(3500);
  await rec.scrollBy(450); await rec.hold(2500);
  await rec.cursorTo(1200, 560, 900); await rec.cursorTo(1500, 520, 1200); await rec.hold(1500);
  await rec.scrollBy(600); await rec.hold(3500);
  return rec.stop();
};

S.s07_weather = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/weather');
  await rec.start('s07_weather');
  await rec.hold(3000);
  await rec.hover(page.getByText(/Farm advice/i).first()); await rec.hold(2500);
  await rec.scrollBy(350); await rec.hold(3000);
  await rec.scrollBy(400); await rec.hold(3000);
  return rec.stop();
};

S.s08_schemes = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/schemes', { settle: 4000 });
  await rec.start('s08_schemes');
  await rec.hold(3000);
  await rec.scrollBy(500); await rec.hold(2500);
  await rec.scrollBy(500); await rec.hold(2000);
  await rec.scrollTop();
  await rec.click(page.getByText(/Eligibility Profile/i).first(), { after: 500 });
  await rec.hold(3500);
  await rec.scrollBy(450); await rec.hold(3000);
  return rec.stop();
};

S.s09_shop = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/marketplace');
  await rec.start('s09_shop');
  await rec.hold(2000);
  await rec.click(page.getByRole('button', { name: /^seeds$/i }), { after: 1500 });
  await rec.scrollBy(500); await rec.hold(2000);
  await rec.scrollTop();
  await rec.click(page.getByRole('button', { name: /^equipment$/i }), { after: 1500 });
  await rec.scrollBy(420); await rec.hold(1200);
  await rec.click(page.getByText('Drip Irrigation Kit – 1 Acre').first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(3000);
  await rec.scrollBy(500); await rec.hold(3000);           // specs
  await rec.scrollBy(600); await rec.hold(3000);           // reviews
  await rec.scrollTop(); await rec.hold(600);
  await rec.click(page.getByRole('button', { name: /ask the supplier/i }), { after: 800 });
  await rec.type(page.getByLabel('Subject'), 'Installation and PMKSY subsidy for 4.5 acres');
  await rec.type(page.getByLabel('Question'), 'Namaskara. I grow ragi and maize on 4.5 acres in Bilikere with a borewell. Can you install the kit, and do you help with the PMKSY drip subsidy paperwork?', { delay: 16 });
  await rec.click(page.getByRole('button', { name: /send question/i }), { after: 1500 });
  await rec.hold(2000);
  await rec.click(page.getByRole('button', { name: 'Close' }), { after: 600 });
  await rec.click(page.getByRole('button', { name: '+', exact: true }), { after: 400 });
  await rec.click(page.getByRole('button', { name: '-', exact: true }), { after: 400 });
  await rec.click(page.getByRole('button', { name: /add to cart/i }), { after: 2000 });
  return rec.stop();
};

S.s10_checkout = async (browser) => {
  const { ctx, page, rec } = await farmer(browser, '/dashboard/farmer/marketplace/cart');
  await rec.start('s10_checkout');
  await rec.hold(2500);
  await rec.click(page.getByRole('link', { name: /proceed to checkout/i }).or(page.getByRole('button', { name: /proceed to checkout/i })).first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(1500);
  for (const [ph, v] of [['Full Name', 'Mahadevappa Gowda'], ['Phone Number', '9845100101'], ['Street Address / Village', 'Survey 112/3, Bilikere'], ['City', 'Hunsur'], ['Pincode', '571105']]) {
    await rec.type(page.getByPlaceholder(ph), v, { delay: 35 });
  }
  await rec.hold(1500);
  await rec.click(page.getByRole('button', { name: /pay .* securely/i }), { after: 300 });
  const rz = page.frameLocator('iframe.razorpay-checkout-frame');
  await rz.getByText('Netbanking', { exact: true }).waitFor({ timeout: 60_000 });
  await rec.hold(2500);
  await rec.click(rz.getByText('Netbanking', { exact: true }), { after: 1500 });
  const popup = ctx.waitForEvent('page', { timeout: 60_000 });
  await rec.click(rz.getByText(/Punjab National Bank/).first(), { after: 1200 });
  // Razorpay test mode opens a mock bank page in a popup: approve it off camera
  await rec.offAir(async () => {
    const p = await popup;
    await p.waitForLoadState();
    await p.getByRole('button', { name: /success/i }).click();
    await page.waitForURL(/marketplace\/orders/, { timeout: 90_000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });
  await rec.hold(3500);
  await rec.click(page.getByRole('button', { name: /details/i }).first(), { after: 800 });
  await rec.hold(3500);
  return rec.stop();
};

S.s11_groupbuy = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/marketplace/community');
  await rec.start('s11_groupbuy');
  await rec.hold(3000);
  await rec.scrollBy(380); await rec.hold(2500);
  await rec.hover(page.getByText(/Ragi MR-6 seed – village bulk order/).first()); await rec.hold(1500);
  await rec.click(page.getByRole('button', { name: /join group buy/i }).nth(1), { after: 1200 });
  await rec.hold(2000);
  await rec.type(page.locator('input[type=number]:visible').first(), '50');
  for (const [ph, v] of [['Full name', 'Mahadevappa Gowda'], ['Mobile number', '9845100101'], ['House / street / village', 'Survey 112/3, Bilikere'], ['Town / city', 'Hunsur'], ['PIN code', '571105']]) {
    const f = page.getByPlaceholder(ph);
    if (!(await f.inputValue())) await rec.type(f, v, { delay: 30 });
  }
  await rec.click(page.getByRole('button', { name: /pledge to join/i }), { after: 2500 });
  await rec.hold(3500);
  return rec.stop();
};

S.s12_orders = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/marketplace/orders');
  await rec.start('s12_orders');
  await rec.hold(2000);
  await rec.scrollBy(500); await rec.hold(2000);
  await rec.scrollTop();
  await rec.click(page.getByRole('link', { name: /wishlist/i }).first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(3000);
  await rec.click(page.getByRole('link', { name: /messages/i }).first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(1500);
  await rec.click(page.getByText('Subsidy for power tiller').first(), { after: 1500 });
  await rec.hold(3500);
  await rec.click(page.getByText(/Installation and PMKSY/).first(), { after: 1500 });
  await rec.hold(3000);
  return rec.stop();
};

// ── Blockchain land integration (real Polygon Amoy transactions) ──
S.s13_propose = async (browser) => {
  const { page, rec } = await farmer(browser, '/dashboard/farmer/integration', { settle: 4000 });
  await rec.start('s13_propose');
  await rec.hold(2500);
  await rec.scrollBy(420); await rec.hold(2500);
  await rec.hover(page.getByText('Javaregowda B').first()); await rec.hold(1500);
  await rec.click(page.getByRole('button', { name: /propose agreement/i }).first(), { after: 1200 });
  await rec.hold(2000);
  await rec.type(page.locator('input[type=number]:visible').first(), '58');
  await rec.select(page.locator('select:visible').first(), '12');
  await rec.click(page.getByRole('button', { name: /review legal document/i }), { after: 1200 });
  await rec.hold(2500);
  await rec.cursorTo(960, 600, 700);
  await rec.scrollBy(500); await rec.hold(2500);
  await rec.scrollBy(500); await rec.hold(2000);
  await rec.type(page.getByPlaceholder('Your AgriLink password (to sign)'), PASSWORD, { delay: 60 });
  await rec.click(page.getByRole('button', { name: /sign & send proposal/i }), { after: 2500 });
  await rec.offAir(async () => {
    await page.getByText(/secured on-chain/i).first().waitFor({ timeout: 240_000 });
    await page.waitForTimeout(1500);
  });
  await rec.hold(3000);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  await rec.scrollBy(1100); await rec.hold(2500);
  await rec.click(page.getByRole('button', { name: /view agreement/i }).first(), { after: 1500 });
  await page.getByText(/Proposed|Created/).first().waitFor({ timeout: 60_000 }).catch(() => {});
  await rec.hold(4000);
  await rec.scrollBy(500); await rec.hold(4000);
  return rec.stop();
};

S.s14_sign = async (browser) => {
  const { ctx, page, rec } = await newSession(browser);
  await apiLogin(ctx, 'javaregowda@agrilink.test');
  await rec.goto('/dashboard/farmer', { settle: 3500 });
  await rec.start('s14_sign');
  await rec.hold(2000);
  await rec.click(page.locator('a[href="/dashboard/notifications"]').first(), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(3500);
  await rec.goto('/dashboard/farmer/integration', { settle: 3500 });
  await rec.scrollBy(1100); await rec.hold(1500);
  await rec.click(page.getByRole('button', { name: /review & sign/i }).first(), { after: 1500 });
  await page.getByRole('button', { name: /sign agreement/i }).and(page.locator(':not([disabled])')).waitFor({ timeout: 60_000 });
  await rec.hold(2500);
  await rec.cursorTo(960, 600, 600); await rec.scrollBy(500); await rec.hold(2500);
  await rec.click(page.getByRole('button', { name: /sign agreement/i }), { after: 800 });
  await rec.type(page.getByPlaceholder('Your AgriLink password'), PASSWORD, { delay: 60 });
  await rec.click(page.getByRole('button', { name: /sign now/i }), { after: 2000 });
  await rec.offAir(async () => {
    await page.getByText(/recorded on Polygon/i).first().waitFor({ timeout: 240_000 });
    await page.waitForTimeout(1500);
  });
  await rec.hold(2500);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  await rec.scrollBy(1100); await rec.hold(2000);
  await rec.click(page.getByRole('button', { name: /view agreement/i }).first(), { after: 1500 });
  await page.getByText(/Fully executed|Signed/i).first().waitFor({ timeout: 60_000 }).catch(() => {});
  await rec.hold(3000);
  await rec.scrollBy(600); await rec.hold(3500);
  await rec.hover(page.locator('a[href*="polygonscan"]').first()); await rec.hold(2000);
  return rec.stop();
};

// ── Supplier: Mysuru Farm Tools & Machinery ──
const supplier = async (browser, url, opts) => {
  const s = await newSession(browser);
  await apiLogin(s.ctx, 'mft@agrilink.test');
  await s.rec.goto(url, { settle: 3000, ...opts });
  return s;
};

S.s15_supplier = async (browser) => {
  const { page, rec } = await supplier(browser, '/dashboard/supplier');
  await rec.start('s15_supplier');
  await rec.hold(3000);
  await rec.click(page.getByRole('button', { name: '30D' }), { after: 2000 });
  await rec.scrollBy(450); await rec.hold(2500);
  await rec.scrollBy(450); await rec.hold(2500);
  await rec.goto('/dashboard/supplier/analytics', { settle: 3000 });
  await rec.hold(2500);
  await rec.scrollBy(500); await rec.hold(2500);
  await rec.scrollBy(500); await rec.hold(2500);
  return rec.stop();
};

S.s16_product = async (browser) => {
  const { page, rec } = await supplier(browser, '/dashboard/supplier/products');
  await rec.start('s16_product');
  await rec.hold(2500);
  await rec.scrollBy(400); await rec.hold(1500); await rec.scrollTop();
  await rec.goto('/dashboard/supplier/products/new', { settle: 2000 });
  await rec.type(page.getByPlaceholder('e.g. Premium Paddy Seeds (MTU 1010)'), 'Solar Insect Light Trap', { delay: 40 });
  await rec.select(page.locator('select').nth(0), 'equipment');
  await rec.select(page.locator('select').nth(1), 'unit');
  await rec.type(page.getByPlaceholder('Describe your product, quality, usage...'), 'Solar-powered UV light trap for night-flying pests in paddy, vegetables and orchards. Charges by day, switches on at dusk automatically. No chemicals, covers about 1 acre.', { delay: 12 });
  await rec.type(page.getByPlaceholder('organic, paddy, karnataka'), 'solar, pest control, organic', { delay: 30 });
  const num = page.locator('input[type=number]');
  for (const [i, v] of [[0, '3450'], [1, '3990'], [2, '40'], [3, '5'], [4, '4.5']]) await rec.type(num.nth(i), v);
  await rec.click(page.getByRole('button', { name: /create product/i }), { after: 2000 });
  const drop = page.locator('label:has(input[type=file])');
  await drop.waitFor({ timeout: 30_000 });
  await rec.hover(drop); await rec.hold(800);
  await page.locator('input[type=file]').setInputFiles('img/solartrap.jpg');
  await rec.offAir(async () => { await page.getByText(/image uploaded/i).first().waitFor({ timeout: 60_000 }); await page.waitForTimeout(1000); });
  await rec.hold(2500);
  await rec.click(page.getByRole('button', { name: /done — view all products/i }), { after: 300 });
  await page.waitForLoadState('networkidle'); await rec.hold(2000);
  const card = page.locator('div').filter({ hasText: 'Solar Insect Light Trap' }).filter({ has: page.getByRole('button', { name: /^publish$/i }) }).last();
  await rec.hover(card.getByText('Solar Insect Light Trap')); await rec.hold(1200);
  await rec.click(card.getByRole('button', { name: /^publish$/i }), { after: 2500 });
  await rec.hold(2000);
  return rec.stop();
};

S.s17_orders = async (browser) => {
  const { page, rec } = await supplier(browser, '/dashboard/supplier/orders');
  await rec.start('s17_orders');
  await rec.hold(2500);
  await rec.type(page.getByPlaceholder(/by ID or Destination/), '297D', { delay: 90 });
  await rec.hold(2000);
  for (let i = 0; i < 3; i++) {
    await rec.click(page.getByRole('button', { name: /advance pipeline to/i }).first(), { after: 2500 });
  }
  await rec.hold(2000);
  await rec.goto('/dashboard/supplier/products/logs', { settle: 2500 });
  await rec.hold(2500);
  await rec.select(page.locator('select').first(), 'Reason: order');
  await rec.hold(3500);
  return rec.stop();
};

S.s18_engage = async (browser) => {
  const { page, rec } = await supplier(browser, '/dashboard/supplier/inquiries');
  await rec.start('s18_engage');
  await rec.hold(2000);
  await rec.click(page.getByRole('button', { name: /Installation and PMKS/ }).first(), { after: 2000 });
  await rec.type(page.getByPlaceholder('Initiating response sequence...'), 'Namaskara Mahadevappa avare. Yes, we install free within 40 km of Mysuru, and we prepare the PMKSY subsidy file with you (RTC, Aadhaar, bank passbook). Our technician can visit Bilikere this Saturday.', { delay: 12 });
  await rec.click(page.locator('button[type=submit]').last(), { after: 2500 });
  await rec.hold(2000);
  await rec.goto('/dashboard/supplier/reviews', { settle: 2500 });
  await rec.click(page.getByRole('button', { name: /not replied yet/i }), { after: 1500 });
  await rec.click(page.getByRole('button', { name: /^reply$/i }).first(), { after: 800 });
  await rec.type(page.getByPlaceholder(/Thank the farmer/), 'Thank you! Glad the sprayer is working well for your crop. Call us any time for spare nozzles.', { delay: 18 });
  await rec.click(page.getByRole('button', { name: /post reply/i }), { after: 2500 });
  await rec.goto('/dashboard/supplier/deals', { settle: 2500 });
  await rec.hold(2000);
  await rec.click(page.getByRole('button', { name: /new deal/i }), { after: 1200 });
  const form = page.locator('form').last();
  const prod = form.locator('select').first();
  await prod.locator('option', { hasText: 'Solar Insect Light Trap' }).waitFor({ state: 'attached', timeout: 30_000 });
  await rec.select(prod, await prod.locator('option', { hasText: 'Solar Insect Light Trap' }).getAttribute('value'));
  await rec.type(form.getByPlaceholder('e.g. Kharif DAP group order'), 'Solar light traps for Hunsur paddy growers', { delay: 30 });
  await rec.type(form.locator('textarea'), 'Join with your neighbours: when 20 traps are pledged everyone pays ₹2,950 instead of ₹3,450, with free delivery to the village.', { delay: 12 });
  await rec.type(form.locator('input[type=number]').nth(0), '20');
  await rec.type(form.locator('input[type=number]').nth(1), '2950');
  await rec.select(form.locator('select').nth(1), '14');
  await rec.click(form.locator('button:not([type=button])').last(), { after: 2500 });
  await rec.hold(3000);
  return rec.stop();
};

// ── Admin (the owner's real account is blurred wherever it appears) ──
const admin = async (browser, url, opts) => {
  const s = await newSession(browser, { blur: BLUR });
  await apiLogin(s.ctx, 'admin@agrilink.test');
  await s.rec.goto(url, { settle: 3000, ...opts });
  return s;
};

S.s19_kyc = async (browser) => {
  const { page, rec } = await admin(browser, '/dashboard/admin/kyc');
  await rec.start('s19_kyc');
  await rec.hold(3000);
  const row = (t) => page.locator('tr', { hasText: t });
  await rec.click(row('Rangaswamy').getByRole('button', { name: /review/i }), { after: 1500 });
  await rec.hold(2500);
  await rec.cursorTo(960, 650, 600);
  await rec.scrollBy(450); await rec.hold(3500);
  await rec.scrollBy(450); await rec.hold(2500);
  await rec.click(page.locator('button.w-10.h-10.rounded-full').last(), { after: 1200 });
  await rec.click(row('Shankar Murthy').getByRole('button', { name: /review/i }), { after: 1500 });
  await rec.hold(2500);
  await rec.cursorTo(960, 650, 600);
  await rec.scrollBy(450); await rec.hold(3000);
  await rec.scrollBy(450); await rec.hold(2500);
  await rec.type(page.getByPlaceholder(/Enter details for approval/), 'GSTIN, trade licence and fertiliser dealer authorisation verified. Welcome to AgriLink!', { delay: 18 });
  await rec.click(page.getByRole('button', { name: /approve kyc/i }), { after: 2500 });
  await rec.hold(2500);
  return rec.stop();
};

S.s20_admin = async (browser) => {
  const { page, rec } = await admin(browser, '/dashboard/admin');
  await rec.start('s20_admin');
  await rec.hold(3000);
  await rec.scrollBy(500); await rec.hold(2500); await rec.scrollTop();
  const nav = async (name) => {
    await rec.click(page.getByRole('link', { name, exact: true }), { after: 300 });
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1500);
  };
  await nav('Users'); await rec.hold(2000);
  await rec.select(page.locator('select').first(), 'Suppliers'); await rec.hold(2500);
  await nav('Orders'); await rec.hold(3000);
  await nav('Transactions'); await rec.hold(1500);
  await rec.select(page.locator('select').first(), 'PAID'); await rec.hold(2500);
  await nav('Moderation'); await rec.hold(1200);
  await rec.click(page.getByRole('button', { name: /all reviews/i }), { after: 2500 });
  await nav('Schemes'); await rec.hold(1500);
  await rec.scrollBy(500); await rec.hold(2000); await rec.scrollTop();
  await nav('Broadcast'); await rec.hold(1200);
  await rec.click(page.getByRole('button', { name: /^farmer$/i }), { after: 500 });
  await rec.click(page.getByRole('button', { name: /^high$/i }), { after: 500 });
  await rec.type(page.getByPlaceholder('e.g. Monsoon advisory'), 'Ragi procurement at MSP: register by 20 December', { delay: 30 });
  await rec.type(page.getByPlaceholder(/Write the announcement/), 'The Karnataka ragi procurement centre at Hunsur APMC is open. Register with your RTC and Aadhaar before 20 December to sell at the MSP of ₹4,886 per quintal.', { delay: 12 });
  await rec.click(page.getByRole('button', { name: /send announcement/i }), { after: 2500 });
  await nav('Audit Trail'); await rec.hold(3500);
  await rec.scrollBy(400); await rec.hold(2000);
  await nav('System Config'); await rec.hold(3500);
  return rec.stop();
};
