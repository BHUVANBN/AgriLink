// Give the two applicants waiting in the admin KYC queue real (SPECIMEN) documents.
//   python3 make_kyc_docs.py out/kyc-rangaswamy rangaswamy
//   python3 make_supplier_docs.py out/kyc-raithamitra
//   node patch-kyc-queue.mjs
import { createRequire } from 'module';
import { client } from './env.mjs';

const cloudinary = createRequire(import.meta.url)('cloudinary').v2;
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
const up = async (file, folder, id) => {
  const r = await cloudinary.uploader.upload(file, { folder, public_id: id, type: 'private', resource_type: 'image', overwrite: true });
  return `cloudinary-private://${r.resource_type}/${r.format ?? ''}/${r.public_id}`;
};

const auth = await client('auth', 'DATABASE_URL_AUTH');
const fdb = await client('farmer', 'DATABASE_URL_FARMER');
const sdb = await client('supplier', 'DATABASE_URL_SUPPLIER');
try {
  // Rangaswamy: RTC is in the name "H. Rangaswamy S/O Honnaiah" → 78% match → manual review
  const r = await auth.user.findUnique({ where: { email: 'rangaswamy@agrilink.test' } });
  const folder = `agrilink/farmers/${r.id}`;
  const aadhaar = await up('out/kyc-rangaswamy/aadhaar.png', `${folder}/aadhaar`, 'aadhaar');
  const rtc = await up('out/kyc-rangaswamy/rtc.png', `${folder}/rtc`, 'rtc');
  await fdb.farmerProfile.update({
    where: { userId: r.id },
    data: { aadhaarCloudUrl: aadhaar, rtcCloudUrl: rtc, rtcOwnerName: 'H. Rangaswamy S/O Honnaiah', nameMatchConfidence: 0.78, nameMatchStatus: 'mismatched', kycStatus: 'submitted' },
  });
  await auth.user.update({ where: { id: r.id }, data: { aadhaarUrl: aadhaar, rtcUrl: rtc, nameMatchConfidence: 0.78, nameMatchStatus: 'mismatched' } });
  console.log('rangaswamy docs ok');

  // Raitha Mitra Agro Traders: business documents
  const s = await auth.user.findUnique({ where: { email: 'tnarasipura@agrilink.test' } });
  const sf = `agrilink/kyc/suppliers/${s.id}`;
  const docs = {
    gstCertUrl: await up('out/kyc-raithamitra/gst.png', sf, 'gst-certificate'),
    tradeLicenseUrl: await up('out/kyc-raithamitra/trade.png', sf, 'trade-licence'),
    businessCertUrl: await up('out/kyc-raithamitra/business.png', sf, 'business-certificate'),
    ownerIdProofUrl: await up('out/kyc-raithamitra/ownerid.png', sf, 'owner-id'),
  };
  await sdb.supplier.update({ where: { userId: s.id }, data: docs });
  console.log('raitha mitra docs ok');
} finally {
  for (const c of [auth, fdb, sdb]) await c.$disconnect();
}
