// Second pass over the Mysuru demo data (safe to re-run):
//  - land boundaries in the {lat,lng,order} shape the sketch-to-map engine stores
//  - a SPECIMEN survey sketch per farmer (private Cloudinary upload, like the API does)
//  - RTC + land-mapping extraction JSON, so the Land Mapping page and Settings show records
//  - supplier business types that match the Settings dropdown
//  - removes the blank "AgriLink update" notifications created by logins (bug fixed)
//
//   python3 make_sketches.py out/farmers.json out/sketches && node patch-land.mjs
import fs from 'fs';
import { createRequire } from 'module';
import { client } from './env.mjs';
import { FARMERS, SUPPLIERS, DOMAIN } from './data.mjs';

const require = createRequire(import.meta.url);
const cloudinary = require('cloudinary').v2;
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });

const auth = await client('auth', 'DATABASE_URL_AUTH');
const fdb = await client('farmer', 'DATABASE_URL_FARMER');
const sdb = await client('supplier', 'DATABASE_URL_SUPPLIER');
const ndb = await client('notification', 'DATABASE_URL_NOTIFICATION');

const BUSINESS_TYPE = { chamundi: 'Sole Proprietorship', kaveri: 'Partnership', mft: 'Private Limited', hunsur: 'Sole Proprietorship', tnarasipura: 'Sole Proprietorship' };
const SEASONS = { Ragi: 'Kharif', Paddy: 'Kharif', Maize: 'Kharif', Tobacco: 'Kharif', Cotton: 'Kharif', Groundnut: 'Rabi', Sugarcane: 'Annual', Coconut: 'Perennial', Tomato: 'Rabi' };

try {
  for (const f of FARMERS) {
    const user = await auth.user.findUnique({ where: { email: `${f.key}@${DOMAIN}` }, select: { id: true } });
    if (!user) { console.log('skip (no user)', f.key); continue; }
    const p = await fdb.farmerProfile.findUnique({ where: { userId: user.id } });
    const boundary = (p.landBoundary ?? []).map((v, i) => (Array.isArray(v) ? { lat: v[0], lng: v[1], order: i + 1 } : v));
    const areaSqM = Math.round(f.acres * 4046.86);

    let sketchRef = p.landSketchUrl;
    const png = `out/sketches/${user.id}.png`;
    if (!sketchRef && fs.existsSync(png)) {
      const r = await cloudinary.uploader.upload(png, { folder: `agrilink/farmers/${user.id}/sketch`, public_id: 'sketch', type: 'private', resource_type: 'image', overwrite: true });
      sketchRef = `cloudinary-private://${r.resource_type}/${r.format ?? ''}/${r.public_id}`;
    }

    const rtc = {
      success: true,
      location: { district: 'Mysuru', taluk: f.taluk, hobli: f.hobli, village: f.village },
      landIdentification: { survey_number: f.survey, hissa_number: f.hissa, valid_from: '2019-20' },
      landDetails: { total_extent: f.raw, phut_kharab_a: '0-00-0', phut_kharab_b: '0-00-0', land_tax: `${(f.acres * 12.5).toFixed(2)}`, soil_type: f.soil },
      ownership: { owners: [f.fullName], account_number: String(100 + Number(f.survey)), mutation_number: `MR ${f.survey}/2016-17` },
      cultivation: f.crops.map((c) => ({ year: '2025-26', season: SEASONS[c.split(' ')[0]] ?? 'Kharif', crop: c, extent: f.raw })),
      confidence: 1,
    };
    const mapping = {
      success: true, surveyNumber: `${f.survey}/${f.hissa}`, center: { lat: p.centerLat, lng: p.centerLng },
      boundary, area_sq_mtrs: areaSqM, map_path: `map_survey_${f.survey}_${f.hissa}.html`, confidence: 0.99,
    };
    await fdb.farmerProfile.update({
      where: { userId: user.id },
      data: { landBoundary: boundary, landSketchUrl: sketchRef, rtcDataJson: rtc, landMappingDataJson: mapping },
    });
    console.log('farmer', f.key, boundary.length, 'pts', sketchRef ? 'sketch ok' : 'NO SKETCH');
  }

  for (const s of SUPPLIERS) {
    const r = await sdb.supplier.updateMany({ where: { email: `${s.key}@${DOMAIN}` }, data: { businessType: BUSINESS_TYPE[s.key] } });
    console.log('supplier', s.key, r.count);
  }

  const del = await ndb.inAppNotification.deleteMany({ where: { topic: 'notification.send', subject: 'AgriLink update', body: 'New update available' } });
  console.log('blank login notifications removed:', del.count);
} finally {
  for (const c of [auth, fdb, sdb, ndb]) await c.$disconnect();
}
