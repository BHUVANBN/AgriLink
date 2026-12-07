// Remove accounts and everything they own, in every service DB + their Cloudinary folders.
//   node remove-accounts.mjs <email-substring>...           → dry run
//   node remove-accounts.mjs <email-substring>... --apply   → delete
// e.g. node remove-accounts.mjs siddaraju@agrilink.test --apply
import { createRequire } from 'module';
import { client } from './env.mjs';
const apply = process.argv.includes('--apply');
const patterns = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!patterns.length) { console.error('give at least one email or email substring'); process.exit(1); }
const auth = await client('auth', 'DATABASE_URL_AUTH'), fdb = await client('farmer', 'DATABASE_URL_FARMER'),
  sdb = await client('supplier', 'DATABASE_URL_SUPPLIER'), mkt = await client('marketplace', 'DATABASE_URL_MARKETPLACE'),
  ndb = await client('notification', 'DATABASE_URL_NOTIFICATION');
const users = await auth.user.findMany({ where: { OR: patterns.map((p) => ({ email: { contains: p } })) }, select: { id: true, fullName: true, companyName: true, role: true } });
const ids = users.map((u) => u.id);
console.log('accounts:', users.map((u) => `${u.role}:${u.fullName ?? u.companyName}`));
const sups = await sdb.supplier.findMany({ where: { userId: { in: ids } }, select: { id: true } });
const sids = sups.map((s) => s.id);
const plan = [
  ['marketplace.dealParticipant', mkt.dealParticipant, { farmerId: { in: ids } }],
  ['marketplace.communityDeal', mkt.communityDeal, { OR: [{ supplierUserId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['marketplace.cartItem', mkt.cartItem, { OR: [{ farmerId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['marketplace.wishlistItem', mkt.wishlistItem, { OR: [{ farmerId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['marketplace.review', mkt.review, { OR: [{ farmerId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['marketplace.inquiry', mkt.inquiry, { OR: [{ farmerId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['marketplace.order', mkt.order, { OR: [{ farmerId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['supplier.supplierOrder', sdb.supplierOrder, { OR: [{ farmerId: { in: ids } }, { supplierId: { in: sids } }] }],
  ['supplier.dailyAnalytics', sdb.dailyAnalytics, { supplierId: { in: sids } }],
  ['supplier.supplier(+products cascade)', sdb.supplier, { id: { in: sids } }],
  ['farmer.landAgreementIndex', fdb.landAgreementIndex, { OR: [{ creatorUserId: { in: ids } }, { partnerUserId: { in: ids } }] }],
  ['farmer.farmerProfile', fdb.farmerProfile, { userId: { in: ids } }],
  ['notification.inAppNotification', ndb.inAppNotification, { userId: { in: ids } }],
  ['notification.notificationLog', ndb.notificationLog, { userId: { in: ids } }],
  ['auth.auditLog', auth.auditLog, { OR: [{ actorId: { in: ids } }, { targetId: { in: ids } }] }],
  ['auth.user', auth.user, { id: { in: ids } }],
];
const prods = await sdb.product.count({ where: { supplierId: { in: sids } } });
console.log('  products under their supplier profile:', prods);
for (const [name, model, where] of plan) {
  const n = await model.count({ where });
  if (apply && n) await model.deleteMany({ where });
  console.log(`  ${name}: ${n}${apply ? ' deleted' : ''}`);
}
if (apply) {
  const cloudinary = createRequire(import.meta.url)('cloudinary').v2;
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
  for (const id of ids) for (const [prefix, type] of [[`agrilink/farmers/${id}/`, 'private'], [`agrilink/farmers/${id}/`, 'upload'], [`agrilink/kyc/suppliers/${id}/`, 'private']]) {
    const r = await cloudinary.api.delete_resources_by_prefix(prefix, { type }).catch(() => ({}));
    const n = Object.keys(r.deleted ?? {}).length; if (n) console.log(`  cloudinary ${prefix} (${type}): ${n} deleted`);
  }
}
for (const c of [auth, fdb, sdb, mkt, ndb]) await c.$disconnect();
