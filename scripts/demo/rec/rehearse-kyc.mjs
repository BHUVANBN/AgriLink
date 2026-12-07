// Off-camera rehearsal: register Siddaraju, verify OTP, upload SPECIMEN Aadhaar
// + RTC through the real OCR pipeline, submit KYC. Prints what the services
// extracted. Clean up afterwards with remove-account.mjs.
import fs from 'fs';
import { createRequire } from 'module';
import { client } from '../env.mjs';
import { PASSWORD } from '../local.mjs';
const require = createRequire(import.meta.url);
const bcrypt = require('bcryptjs');

const API = 'http://localhost:8080', ORIGIN = 'http://localhost:3000';
const EMAIL = process.argv[2] ?? 'siddaraju@agrilink.test', PASS = PASSWORD, OTP = '482913';
let cookie = '';
async function call(method, path, { json, file } = {}) {
  const headers = { Origin: ORIGIN, Cookie: cookie };
  let body;
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (file) { body = new FormData(); body.append('file', new Blob([fs.readFileSync(file)], { type: 'image/png' }), file.split('/').pop()); }
  const r = await fetch(API + path, { method, headers, body });
  const set = r.headers.getSetCookie?.() ?? [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data };
}

const auth = await client('auth', 'DATABASE_URL_AUTH');
try {
  let r = await call('POST', '/auth/register/farmer', { json: { fullName: 'Siddaraju K', email: EMAIL, phone: '9845100111', password: PASS } });
  console.log('register', r.status, JSON.stringify(r.data).slice(0, 160));
  const userId = r.data?.data?.userId;
  await auth.user.update({ where: { id: userId }, data: { emailOtpHash: await bcrypt.hash(OTP, 10) } });
  r = await call('POST', '/auth/verify-otp', { json: { userId, otp: OTP } }); console.log('verify', r.status);
  r = await call('POST', '/auth/login', { json: { email: EMAIL, password: PASS } }); console.log('login', r.status);
  const t0 = Date.now();
  r = await call('POST', '/farmer/documents/aadhaar', { file: 'out/kyc/aadhaar.png' });
  console.log('aadhaar', r.status, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(r.data).slice(0, 600));
  const t1 = Date.now();
  r = await call('POST', '/farmer/documents/rtc', { file: 'out/kyc/rtc.png' });
  console.log('rtc', r.status, ((Date.now() - t1) / 1000).toFixed(1) + 's', JSON.stringify(r.data).slice(0, 900));
  r = await call('GET', '/farmer/profile');
  const p = r.data.data;
  console.log('profile', { name: p.nameEnglish, kannada: p.nameKannada, survey: p.surveyNumber, acres: p.totalExtentAcres, village: p.village, aadhaarVerified: p.aadhaarVerified, rtcVerified: p.rtcVerified, match: p.nameMatchConfidence });
  if (!process.argv.includes('--no-submit')) {
    r = await call('POST', '/farmer/kyc/submit'); console.log('submit', r.status, JSON.stringify(r.data).slice(0, 300));
  }
} finally { await auth.$disconnect(); }
