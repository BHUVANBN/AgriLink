// Seeds the Mysuru demo dataset into all AgriLink service DBs.
//   node seed.mjs            → create/refresh (idempotent)
//   node seed.mjs --clean    → remove everything this script created
import fs from 'fs';
import { createRequire } from 'module';
import { client } from './env.mjs';
import { DOMAIN, PASSWORD, ADMIN, FARMERS, SUPPLIERS, PRODUCTS } from './data.mjs';

const require = createRequire('/home/batman/Projects/AgriLink/scripts/demo/');
const bcrypt = require('bcryptjs');
const cloudinary = require('cloudinary').v2;
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});
const IMG_DIR = '/home/batman/Projects/AgriLink/scripts/demo/img';

const auth = await client('auth', 'DATABASE_URL_AUTH');
const farmerDb = await client('farmer', 'DATABASE_URL_FARMER');
const supDb = await client('supplier', 'DATABASE_URL_SUPPLIER');
const mkt = await client('marketplace', 'DATABASE_URL_MARKETPLACE');
const notif = await client('notification', 'DATABASE_URL_NOTIFICATION');

const DAY = 86400_000;
const ago = (d, h = 10, m = 0) => { const t = new Date(Date.now() - d * DAY); t.setHours(h, m, 0, 0); return t; };
const emailOf = (key) => `${key}@${DOMAIN}`;
const slugify = (t) => t.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').slice(0, 100);
const PIN = { Hunsur: '571105', Nanjangud: '571301', 'T. Narasipura': '571122', Mysuru: '570008', 'H.D. Kote': '571121', 'K.R. Nagar': '571604', Periyapatna: '571102' };

async function demoUsers() {
  return auth.user.findMany({ where: { email: { endsWith: `@${DOMAIN}` } }, select: { id: true, email: true, role: true } });
}

// ───────────────────────────── clean ─────────────────────────────
async function clean() {
  const users = await demoUsers();
  const ids = users.map((u) => u.id);
  const sups = await supDb.supplier.findMany({ where: { userId: { in: ids } }, select: { id: true } });
  const supIds = sups.map((s) => s.id);
  const prods = await supDb.product.findMany({ where: { supplierId: { in: supIds } }, select: { id: true } });
  for (const p of prods) {
    await cloudinary.api.delete_resources_by_prefix(`agrilink/products/${p.id}/`).catch((e) => console.warn('cloudinary', e.message));
  }
  const prodIds = prods.map((p) => p.id);
  await mkt.dealParticipant.deleteMany({ where: { OR: [{ farmerId: { in: ids } }, { deal: { supplierId: { in: supIds } } }] } });
  await mkt.communityDeal.deleteMany({ where: { supplierId: { in: supIds } } });
  await mkt.inquiry.deleteMany({ where: { OR: [{ farmerId: { in: ids } }, { supplierId: { in: supIds } }] } });
  await mkt.review.deleteMany({ where: { OR: [{ farmerId: { in: ids } }, { productId: { in: prodIds } }] } });
  await mkt.wishlistItem.deleteMany({ where: { OR: [{ farmerId: { in: ids } }, { productId: { in: prodIds } }] } });
  await mkt.cartItem.deleteMany({ where: { OR: [{ farmerId: { in: ids } }, { productId: { in: prodIds } }] } });
  await mkt.order.deleteMany({ where: { OR: [{ farmerId: { in: ids } }, { supplierId: { in: supIds } }] } });
  await supDb.dailyAnalytics.deleteMany({ where: { supplierId: { in: supIds } } });
  await supDb.supplierOrder.deleteMany({ where: { supplierId: { in: supIds } } });
  await supDb.inventoryLog.deleteMany({ where: { supplierId: { in: supIds } } });
  await supDb.product.deleteMany({ where: { supplierId: { in: supIds } } });
  await supDb.supplier.deleteMany({ where: { id: { in: supIds } } });
  await farmerDb.landAgreementIndex.deleteMany({ where: { OR: [{ creatorUserId: { in: ids } }, { partnerUserId: { in: ids } }] } });
  await farmerDb.farmerProfile.deleteMany({ where: { userId: { in: ids } } });
  await notif.inAppNotification.deleteMany({ where: { userId: { in: ids } } });
  await notif.notificationLog.deleteMany({ where: { userId: { in: ids } } });
  await auth.auditLog.deleteMany({ where: { OR: [{ actorId: { in: ids } }, { targetId: { in: ids } }] } });
  await auth.user.deleteMany({ where: { id: { in: ids } } });
  console.log(`removed ${users.length} users, ${supIds.length} suppliers, ${prodIds.length} products`);
}

// ───────────────────────────── seed ─────────────────────────────
function parcel(lat, lng, acres, jitter = 0.12) {
  const side = Math.sqrt(acres * 4046.86);               // metres
  const dLat = side / 111320 / 2;
  const dLng = side / (111320 * Math.cos((lat * Math.PI) / 180)) / 2;
  const j = (k) => 1 + jitter * Math.sin(lat * 1000 + k * 1.7);
  return [
    [lat + dLat * j(1), lng - dLng * j(2)],
    [lat + dLat * j(3) * 0.95, lng + dLng * j(4)],
    [lat - dLat * j(5), lng + dLng * j(6) * 0.97],
    [lat - dLat * j(7) * 0.92, lng - dLng * j(8)],
  ].map(([a, b], i) => ({ lat: Number(a.toFixed(6)), lng: Number(b.toFixed(6)), order: i + 1 }));
}

async function upsertUser(u, role, extra) {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const data = { phone: u.phone, passwordHash, role, emailVerified: true, isActive: true, ...extra };
  return auth.user.upsert({ where: { email: u.email }, update: data, create: { email: u.email, ...data } });
}

async function seed() {
  const ids = {};
  // Admin
  const admin = await upsertUser(ADMIN, 'admin', { fullName: ADMIN.fullName, kycStatus: 'not_started', createdAt: ago(120) });
  ids.admin = admin.id;

  // Farmers
  // Javaregowda's parcel sits right next to Mahadevappa's (land integration demo)
  const mah = FARMERS.find((f) => f.key === 'mahadevappa');
  const jav = FARMERS.find((f) => f.key === 'javaregowda');
  const half = (a, lat) => Math.sqrt(a * 4046.86) / (111320 * Math.cos((lat * Math.PI) / 180)) / 2;
  jav.lat = mah.lat - 0.0001;
  jav.lng = Number((mah.lng + half(mah.acres, mah.lat) + half(jav.acres, jav.lat) + 0.00002).toFixed(6));

  for (const [i, f] of FARMERS.entries()) {
    const email = emailOf(f.key);
    const created = ago(95 - i * 6);
    const u = await upsertUser({ email, phone: f.phone }, 'farmer', {
      fullName: f.fullName,
      kycStatus: f.pending ? 'pending' : 'approved',
      kycSubmittedAt: f.pending ? ago(1, 16, 20) : ago(88 - i * 6),
      kycReviewedAt: f.pending ? null : ago(87 - i * 6),
      kycReviewedBy: f.pending ? null : admin.id,
      nameMatchConfidence: 0.96, nameMatchStatus: 'matched',
      createdAt: created,
    });
    ids[f.key] = u.id;
    const address = `${f.gender === 'F' ? 'W/O' : 'S/O'} ${f.gender === 'F' ? 'Siddaiah' : 'Late Puttegowda'}, ${f.village}, ${f.taluk} Taluk, Mysuru District, Karnataka - ${PIN[f.taluk]}`;
    const profile = {
      nameEnglish: f.fullName, nameKannada: f.kannada, nameDisplay: f.fullName, nameNormalized: f.fullName.toLowerCase(),
      dob: f.dob, gender: f.gender === 'F' ? 'Female' : 'Male', aadhaarAddress: address, aadhaarVerified: true,
      district: 'Mysuru', taluk: f.taluk, hobli: f.hobli, village: f.village,
      surveyNumber: `${f.survey}/${f.hissa}`, hissaNumber: f.hissa, totalExtentRaw: f.raw, totalExtentAcres: f.acres,
      soilType: f.soil, irrigationType: f.irrigation, rtcOwnerName: f.fullName, rtcVerified: true,
      landBoundary: parcel(f.lat, f.lng, f.acres), centerLat: f.lat, centerLng: f.lng,
      nameMatchConfidence: 0.96, nameMatchStatus: 'matched',
      kycStatus: f.pending ? 'submitted' : 'approved',
      kycSubmittedAt: f.pending ? ago(1, 16, 20) : ago(88 - i * 6),
      kycApprovedAt: f.pending ? null : ago(87 - i * 6),
      readyToIntegrate: !!f.ready, landOwnershipType: 'OWNED', casteCategory: f.caste, annualIncomeINR: f.income,
      hasKCC: f.kcc, hasAadhaarLinkedBank: true, hasLivestock: f.livestock, farmingType: f.farming, cropsGrown: f.crops,
      createdAt: created,
    };
    await farmerDb.farmerProfile.upsert({ where: { userId: u.id }, update: profile, create: { userId: u.id, ...profile } });
  }

  // Suppliers
  const TAX = { chamundi: 0.05, kaveri: 0.05, mft: 0.12, hunsur: 0.05, tnarasipura: 0.05 };
  const sup = {};
  for (const [i, s] of SUPPLIERS.entries()) {
    const email = emailOf(s.key);
    const u = await upsertUser({ email, phone: s.phone }, 'supplier', {
      fullName: s.owner, companyName: s.companyName,
      kycStatus: s.pending ? 'pending' : 'approved',
      kycSubmittedAt: s.pending ? ago(2, 11, 5) : ago(80 - i * 5),
      kycReviewedAt: s.pending ? null : ago(79 - i * 5),
      kycReviewedBy: s.pending ? null : admin.id,
      createdAt: ago(84 - i * 5),
    });
    ids[s.key] = u.id;
    const data = {
      companyName: s.companyName, email, phone: s.phone, upiId: s.upi, gstNumber: s.gst,
      address: { ...s.address, text: `${s.address.street}, ${s.address.area}, ${s.address.city}, Karnataka ${s.address.pincode}` },
      businessType: s.businessType, yearsInOperation: s.years, productCategories: s.categories,
      kycStatus: s.pending ? 'PENDING' : 'APPROVED',
      kycSubmittedAt: s.pending ? ago(2, 11, 5) : ago(80 - i * 5),
      kycReviewedAt: s.pending ? null : ago(79 - i * 5),
      kycReviewedBy: s.pending ? null : admin.id,
      taxRate: TAX[s.key], taxInclusive: true, isActive: true, createdAt: ago(84 - i * 5),
    };
    sup[s.key] = await supDb.supplier.upsert({ where: { userId: u.id }, update: data, create: { userId: u.id, ...data } });
  }

  // Products (+ images on Cloudinary, same folder layout as the upload API)
  const prod = {};
  for (const [i, p] of PRODUCTS.entries()) {
    const s = sup[p.supplier];
    const slug = slugify(p.name);
    const base = {
      supplierId: s.id, name: p.name, category: p.category, description: p.description, price: p.price, mrp: p.mrp,
      unit: p.unit, reorderThreshold: p.threshold, tags: p.tags, specifications: p.specs, weight: p.weight, status: 'active',
    };
    let row = await supDb.product.findUnique({ where: { slug } });
    if (!row) {
      row = await supDb.product.create({
        data: { ...base, slug, sku: `${s.id.slice(0, 8).toUpperCase()}-${String(i + 1).padStart(3, '0')}`, stockQuantity: p.stock, images: [], createdAt: ago(75 - i) },
      });
    } else {
      row = await supDb.product.update({ where: { id: row.id }, data: base });
    }
    if (!row.images.length) {
      const urls = [];
      for (const k of p.img) {
        const r = await cloudinary.uploader.upload(`${IMG_DIR}/${k}.jpg`, { folder: `agrilink/products/${row.id}`, quality: 'auto', fetch_format: 'auto' });
        urls.push(r.secure_url);
      }
      row = await supDb.product.update({ where: { id: row.id }, data: { images: urls } });
      console.log('  image ✓', p.name);
    }
    prod[p.name.split(' – ')[0].split(' (')[0]] = row;
  }
  const P = (prefix) => {
    const k = Object.keys(prod).find((n) => n.startsWith(prefix));
    if (!k) throw new Error('no product ' + prefix);
    return prod[k];
  };

  // History only once
  const farmerIds = FARMERS.map((f) => ids[f.key]);
  if (await mkt.order.count({ where: { farmerId: { in: farmerIds } } })) {
    console.log('history already present — skipping orders/reviews/deals (use --clean to reset)');
    return ids;
  }

  // ── Orders ──
  const F = Object.fromEntries(FARMERS.map((f) => [f.key, f]));
  const S = Object.fromEntries(SUPPLIERS.map((s) => [s.key, s]));
  const ORDERS = [
    ['mahadevappa', 'chamundi', [['Ragi Seeds', 10], ['Groundnut Seeds', 45]], 26, 'DELIVERED', 'COD'],
    ['mahadevappa', 'mft', [['Knapsack Sprayer', 1], ['Harvesting Sickle', 3]], 19, 'DELIVERED', 'RAZORPAY'],
    ['mahadevappa', 'hunsur', [['Cattle Feed', 4], ['Jute Gunny', 1]], 6, 'SHIPPED', 'RAZORPAY'],
    ['mahadevappa', 'kaveri', [['Neem Seed', 2]], 2, 'CONFIRMED', 'COD'],
    ['shivamma', 'kaveri', [['Nanjangud Rasabale', 600], ['Organic Farmyard', 20]], 24, 'DELIVERED', 'RAZORPAY'],
    ['shivamma', 'kaveri', [['Neem Seed', 3]], 9, 'DELIVERED', 'COD'],
    ['shivamma', 'mft', [['Drip Irrigation', 2]], 15, 'DELIVERED', 'RAZORPAY'],
    ['basavaraju', 'chamundi', [['Paddy Seeds', 3]], 22, 'DELIVERED', 'COD'],
    ['basavaraju', 'kaveri', [['Sugarcane Setts', 40]], 20, 'DELIVERED', 'RAZORPAY'],
    ['lakshmamma', 'chamundi', [['Ragi Seeds', 8]], 25, 'DELIVERED', 'COD'],
    ['lakshmamma', 'hunsur', [['Vermicompost', 6]], 12, 'DELIVERED', 'COD'],
    ['chikkanna', 'chamundi', [['Groundnut Seeds', 90]], 18, 'DELIVERED', 'RAZORPAY'],
    ['chikkanna', 'mft', [['Open-Well', 1]], 8, 'PROCESSING', 'RAZORPAY'],
    ['chikkanna', 'hunsur', [['Jute Gunny', 2]], 7, 'DELIVERED', 'COD'],
    ['nagaraj', 'chamundi', [['Paddy Seeds', 4]], 21, 'DELIVERED', 'RAZORPAY'],
    ['nagaraj', 'mft', [['Pruning Secateurs', 2], ['Draw Hoe', 1]], 5, 'SHIPPED', 'COD'],
    ['puttaswamy', 'mft', [['Power Tiller', 1]], 11, 'DELIVERED', 'RAZORPAY'],
    ['puttaswamy', 'hunsur', [['Cattle Feed', 6]], 3, 'PLACED', 'COD'],
    ['sowmya', 'chamundi', [['Hybrid Tomato', 3]], 17, 'DELIVERED', 'RAZORPAY'],
    ['sowmya', 'mft', [['Shade Net', 2]], 14, 'DELIVERED', 'COD'],
    ['sowmya', 'kaveri', [['Neem Seed', 2]], 1, 'PLACED', 'RAZORPAY'],
    ['javaregowda', 'hunsur', [['Cattle Feed', 3], ['Vermicompost', 4]], 10, 'DELIVERED', 'COD'],
    ['javaregowda', 'chamundi', [['Ragi Seeds', 6]], 4, 'CANCELLED', 'COD'],
    ['basavaraju', 'mft', [['Knapsack Sprayer', 1]], 0, 'PLACED', 'COD'],
  ];
  const CARRIER = { mft: 'VRL Logistics', hunsur: 'Shree Anjaneya Transport', chamundi: 'Local delivery', kaveri: 'Local delivery' };
  const sold = new Map(); // productId → qty (non-cancelled)
  const logs = [];
  const analytics = new Map(); // supplierId|date → agg
  const orders = {};
  let n = 0;
  for (const [fk, sk, lines, days, status, method] of ORDERS) {
    n++;
    const f = F[fk], s = sup[sk];
    const created = ago(days, 9 + (n % 8), (n * 7) % 60);
    const items = lines.map(([pn, q]) => {
      const p = P(pn);
      return { productId: p.id, supplierId: s.id, name: p.name, unit: p.unit, image: p.images[0] ?? null, quantity: q, pricePaise: p.price, totalPaise: p.price * q };
    });
    const itemTotal = items.reduce((a, b) => a + b.totalPaise, 0);
    const shippingPaise = 5000;
    const taxPaise = Math.floor(itemTotal - itemTotal / (1 + s.taxRate));
    const totals = { subtotalPaise: itemTotal - taxPaise, taxPaise, shippingPaise, totalPaise: itemTotal + shippingPaise };
    const paid = method === 'RAZORPAY' || status === 'DELIVERED';
    const orderNumber = `ORD-MYS${String(1000 + n)}`;
    const shippingAddress = { fullName: f.fullName, phone: f.phone, street: `${f.survey}, ${f.village}`, city: f.taluk, state: 'Karnataka', pincode: PIN[f.taluk] };
    const shipped = ['SHIPPED', 'DELIVERED'].includes(status);
    const o = await mkt.order.create({
      data: {
        orderNumber, farmerId: ids[fk], supplierId: s.id, supplierUserId: ids[sk], items, ...totals,
        paymentMethod: method, paymentStatus: paid ? 'PAID' : 'PENDING',
        razorpayOrderId: method === 'RAZORPAY' ? `order_demo${String(n).padStart(4, '0')}` : null,
        razorpayPaymentId: method === 'RAZORPAY' ? `pay_demo${String(n).padStart(4, '0')}` : null,
        paidAt: paid ? (method === 'RAZORPAY' ? created : ago(Math.max(days - 3, 0), 15)) : null,
        orderStatus: status, shippingAddress,
        trackingNumber: shipped && sk !== 'chamundi' && sk !== 'kaveri' ? `MYS${(83412 + n * 137).toString()}` : null,
        carrier: shipped ? CARRIER[sk] : null,
        estimatedDelivery: shipped ? ago(Math.max(days - 3, -2), 18) : null,
        actualDelivery: status === 'DELIVERED' ? ago(Math.max(days - 3, 0), 17) : null,
        createdAt: created, updatedAt: ago(Math.max(days - (status === 'DELIVERED' ? 3 : 1), 0), 17),
      },
    });
    orders[`${fk}:${n}`] = o;
    await supDb.supplierOrder.create({
      data: { orderNumber, supplierId: s.id, farmerId: ids[fk], items, totalPaise: totals.totalPaise, paymentStatus: paid ? 'PAID' : 'PENDING', orderStatus: status, shippingAddress, createdAt: created },
    });
    if (status === 'CANCELLED') continue;
    const day = new Date(created); day.setHours(0, 0, 0, 0);
    const key = `${s.id}|${day.toISOString()}`;
    const agg = analytics.get(key) ?? { supplierId: s.id, date: day, revenuePaise: 0, orderCount: 0, unitsSold: 0, cats: {}, top: {} };
    agg.revenuePaise += totals.totalPaise; agg.orderCount += 1;
    for (const it of items) {
      const p = Object.values(prod).find((x) => x.id === it.productId);
      agg.unitsSold += it.quantity;
      agg.cats[p.category] = (agg.cats[p.category] ?? 0) + it.totalPaise;
      agg.top[p.id] = (agg.top[p.id] ?? 0) + it.totalPaise;
      sold.set(p.id, (sold.get(p.id) ?? 0) + it.quantity);
      logs.push({ productId: p.id, supplierId: s.id, change: -it.quantity, reason: 'order', referenceId: orderNumber, notes: `Auto-decremented for order ${orderNumber}`, createdAt: created });
    }
    analytics.set(key, agg);
  }

  // Inventory: opening stock = current + sold; logs replay to the current figure
  for (const p of Object.values(prod)) {
    const spec = PRODUCTS.find((x) => x.name === p.name);
    const opening = spec.stock + (sold.get(p.id) ?? 0);
    await supDb.product.update({ where: { id: p.id }, data: { stockQuantity: spec.stock } });
    let level = opening;
    await supDb.inventoryLog.create({ data: { productId: p.id, supplierId: p.supplierId, change: opening, reason: 'manual', previousStock: 0, newStock: opening, notes: 'Initial stock on product creation', createdAt: p.createdAt } });
    for (const l of logs.filter((x) => x.productId === p.id).sort((a, b) => a.createdAt - b.createdAt)) {
      await supDb.inventoryLog.create({ data: { ...l, previousStock: level, newStock: level + l.change } });
      level += l.change;
    }
  }
  // one restock entry so the log page shows more than sales
  const ragi = P('Ragi Seeds');
  await supDb.inventoryLog.create({ data: { productId: ragi.id, supplierId: ragi.supplierId, change: 0, reason: 'adjustment', previousStock: 820, newStock: 820, notes: 'Stock audit before kharif season', createdAt: ago(1, 18) } });

  for (const a of analytics.values()) {
    const topProductId = Object.entries(a.top).sort((x, y) => y[1] - x[1])[0][0];
    await supDb.dailyAnalytics.create({ data: { supplierId: a.supplierId, date: a.date, revenuePaise: a.revenuePaise, orderCount: a.orderCount, unitsSold: a.unitsSold, topProductId, categoryBreakdown: a.cats } });
  }

  // ── Reviews (verified, on delivered orders) ──
  const orderFor = (fk, pn) => Object.entries(orders).find(([k, o]) => k.startsWith(fk + ':') && o.orderStatus === 'DELIVERED' && o.items.some((i) => i.productId === P(pn).id))?.[1];
  const REVIEWS = [
    ['mahadevappa', 'Ragi Seeds', 5, 'Excellent germination', 'Sowed in the first week of July after the pre-monsoon showers. Almost every seed came up and the crop stood well through the dry spell in August.', 'Thank you Mahadevappa avare! We will keep the fresh MR-6 lot aside for you next season.'],
    ['mahadevappa', 'Groundnut Seeds', 4, 'Good bold kernels', 'Kernels were clean and well graded. Germination around 85%. Delivery took one extra day but the packing was good.'],
    ['mahadevappa', 'Knapsack Sprayer', 5, 'Strong pump, no leakage', 'Used it for the full tobacco season. Pressure is steady and the straps are comfortable. Worth the price.', 'Glad it served you well. Spare washers are available at our Hebbal shop free of cost.'],
    ['shivamma', 'Nanjangud Rasabale', 5, 'Healthy plants, very good survival', 'Planted 600 plants, only a handful failed. True Rasabale plants – the leaves and growth are exactly like our old garden. Very happy.', 'Thank you Shivamma avare. Please share photos at bunch emergence, we would love to see them!'],
    ['shivamma', 'Organic Farmyard', 4, 'Well decomposed', 'Good quality manure, no bad smell and no weed seeds. Bags were a little under 40 kg on our scale.'],
    ['shivamma', 'Drip Irrigation', 5, 'Water bill and labour both reduced', 'Installed on 2 acres of banana. Their technician came and laid the lines himself. Saving a lot of water from the canal turns.'],
    ['shivamma', 'Neem Seed', 5, 'Works on thrips', 'Sprayed 5 ml per litre on turmeric. Thrips reduced within a week and no harm to the bees.'],
    ['basavaraju', 'Paddy Seeds', 4, 'Uniform nursery', 'Nursery came up evenly. Transplanted on time near Talakadu. Waiting for harvest.'],
    ['basavaraju', 'Sugarcane Setts', 4, 'Fresh setts', 'Setts were fresh and buds were healthy. Germination good after 30 days.'],
    ['lakshmamma', 'Ragi Seeds', 5, 'Best ragi seed in our area', 'Good seed, honest price. Neighbours also asked where I bought it.'],
    ['lakshmamma', 'Vermicompost', 5, 'Soft and black', 'Very fine compost, mixed it in the avare rows. Plants are greener than last year.'],
    ['chikkanna', 'Groundnut Seeds', 3, 'Germination could be better', 'About 80% germination in my red sandy soil. Price is fair but I expected better.', 'Sorry to hear that Chikkanna avare. Please call us – we will check the lot number and send a seed treatment pack free for your next sowing.'],
    ['nagaraj', 'Paddy Seeds', 5, 'Good grain quality', 'Good yield in Saligrama. The rice mill gave a good rate for the grain.'],
    ['puttaswamy', 'Power Tiller', 4, 'Powerful and easy to handle', 'Tills my red loamy soil easily. Helped me apply for the Krishi Yantra Dhare subsidy too. Fuel use is a little high.', 'Thank you! Running it at 3/4 throttle for light tilling will save fuel. First service is free.'],
    ['sowmya', 'Hybrid Tomato', 5, 'No leaf curl this year', 'Arka Rakshak really resisted leaf curl. Getting 25 kg crates every alternate day for the Mysuru APMC.'],
    ['sowmya', 'Shade Net', 4, 'Good for nursery', 'Using it for my chilli nursery. Material is strong. Delivery was quick.'],
    ['javaregowda', 'Cattle Feed', 5, 'Milk yield increased', 'My two HF cows gave almost 2 litres more per day after two weeks on this feed.'],
  ];
  for (const [i, [fk, pn, rating, title, body, reply]] of REVIEWS.entries()) {
    const o = orderFor(fk, pn);
    if (!o) throw new Error(`no delivered order for review ${fk} ${pn}`);
    const p = P(pn);
    const created = new Date(o.actualDelivery.getTime() + (1 + (i % 3)) * DAY);
    await mkt.review.create({
      data: { productId: p.id, supplierId: p.supplierId, farmerId: ids[fk], orderId: o.id, rating, title, body, isVerified: true,
        supplierReply: reply ?? null, supplierRepliedAt: reply ? new Date(created.getTime() + 0.6 * DAY) : null, createdAt: created },
    });
  }
  for (const p of Object.values(prod)) {
    const agg = await mkt.review.aggregate({ where: { productId: p.id, isFlagged: false }, _avg: { rating: true }, _count: { _all: true } });
    await supDb.product.update({ where: { id: p.id }, data: { rating: Number((agg._avg.rating ?? 0).toFixed(2)), reviewCount: agg._count._all } });
  }

  // ── Inquiries ──
  const INQ = [
    ['mahadevappa', 'Power Tiller', 'Subsidy for power tiller', 'Namaskara. Can I get the Krishi Yantra Dhare subsidy on this tiller? I have 4.5 acres in Hunsur taluk and a KCC card. What documents are needed?', 'RESPONDED',
      [['supplier', 'Namaskara Mahadevappa avare. Yes, small and marginal farmers get up to 50% subsidy through the Raitha Samparka Kendra. Bring your RTC, Aadhaar and bank passbook – we will help you file it.']], 3],
    ['sowmya', 'Hybrid Tomato', 'Stock for rabi sowing', 'Will Arka Rakshak seeds be in stock in the first week of January? I need around 60 g for my next planting.', 'OPEN', [], 1],
    ['puttaswamy', 'Neem Seed', 'Neem extract for ginger', 'Is this safe to use on ginger along with Trichoderma? Shoot borer is a problem in Bettadapura this year.', 'RESOLVED',
      [['supplier', 'Yes, it is compatible with Trichoderma if you keep 3–4 days gap between the two. Spray 5 ml per litre at 15-day intervals.'], ['farmer', 'Thank you, I will order 2 litres after the rains.']], 8],
    ['chikkanna', 'Open-Well', 'Single phase supply', 'We get only single phase power in the day at Sargur. Will this pump run without a starter problem?', 'RESPONDED',
      [['supplier', 'Yes, this model is designed for single phase with a capacitor-start panel included. Our technician will set it up during installation.']], 9],
  ];
  for (const [fk, pn, subject, body, status, replies, days] of INQ) {
    const p = P(pn);
    const s = Object.values(sup).find((x) => x.id === p.supplierId);
    const created = ago(days, 11);
    const last = replies.length ? new Date(created.getTime() + replies.length * 0.4 * DAY) : created;
    await mkt.inquiry.create({
      data: {
        productId: p.id, farmerId: ids[fk], supplierId: s.id, supplierUserId: s.userId, subject, body, status, lastMessageAt: last, createdAt: created,
        replies: { create: replies.map(([role, message], k) => ({ senderId: role === 'farmer' ? ids[fk] : s.userId, senderRole: role, message, createdAt: new Date(created.getTime() + (k + 1) * 0.4 * DAY) })) },
      },
    });
  }

  // ── Community deals (group buying) ──
  const DEALS = [
    ['Vermicompost', 'Group buy: Vermicompost before kharif', 'Order together with farmers in Hunsur and Mysuru taluks – 100 bags unlock 15% off and free delivery to your village.', 100, 0.85, 6,
      [['javaregowda', 15], ['lakshmamma', 10], ['sowmya', 19], ['puttaswamy', 20]]],
    ['Drip Irrigation', 'Drip kits for Nanjangud & Varuna growers', 'Ten farmers together get the kit at ₹19,900 with free installation by our technician.', 10, 19900 / 22500, 12,
      [['shivamma', 2], ['sowmya', 1], ['chikkanna', 1]]],
    ['Ragi Seeds', 'Ragi MR-6 seed – village bulk order', 'Certified MR-6 at ₹66/kg when we reach 500 kg together. Delivered to the Raitha Samparka Kendra.', 500, 66 / 78, 9,
      [['basavaraju', 60], ['lakshmamma', 50], ['javaregowda', 100], ['puttaswamy', 100]]],
  ];
  for (const [i, [pn, title, description, target, factor, endsIn, parts]] of DEALS.entries()) {
    const p = P(pn);
    const s = Object.values(sup).find((x) => x.id === p.supplierId);
    await mkt.communityDeal.create({
      data: {
        productId: p.id, supplierId: s.id, supplierUserId: s.userId, title, description, targetQuantity: target,
        currentQuantity: parts.reduce((a, [, q]) => a + q, 0), originalPricePaise: p.price, dealPricePaise: Math.round(p.price * factor),
        endsAt: new Date(Date.now() + endsIn * DAY), isActive: true, createdAt: ago(5 + i * 2),
        participants: { create: parts.map(([fk, q], k) => ({ farmerId: ids[fk], quantity: q, createdAt: ago(4 + i * 2 - k * 0.5) })) },
      },
    });
  }

  // ── Wishlist ──
  for (const [fk, pn] of [['mahadevappa', 'Power Tiller'], ['mahadevappa', 'Drip Irrigation'], ['sowmya', 'Open-Well'], ['javaregowda', 'Power Tiller']]) {
    const p = P(pn);
    await mkt.wishlistItem.create({ data: { farmerId: ids[fk], productId: p.id, supplierId: p.supplierId,
      snapshot: { id: p.id, name: p.name, price: p.price, mrp: p.mrp, unit: p.unit, category: p.category, image: p.images[0] ?? null, images: p.images } } });
  }

  // ── In-app notifications ──
  const N = [
    ['mahadevappa', 'kyc.approved', 'KYC approved', 'Your Aadhaar and RTC have been verified. You can now shop, join group buys and propose land integration.', 87, true],
    ['mahadevappa', 'order.status.updated', 'Order ORD-MYS1002 delivered', 'Your Knapsack Sprayer and Harvesting Sickle from Mysore Farm Tools & Machinery were delivered.', 16, true],
    ['mahadevappa', 'review.replied', 'Chamundi Agro Centre replied to your review', '“Thank you Mahadevappa avare! We will keep the fresh MR-6 lot aside for you next season.”', 20, true],
    ['mahadevappa', 'inquiry.replied', 'Reply from Mysore Farm Tools & Machinery', 'Yes, small and marginal farmers get up to 50% subsidy through the Raitha Samparka Kendra…', 2.6, false],
    ['mahadevappa', 'order.status.updated', 'Order ORD-MYS1003 shipped', 'Cattle Feed Pellets and Jute Gunny Bags are on the way with Shree Anjaneya Transport.', 4, false],
    ['mahadevappa', 'order.status.updated', 'Order ORD-MYS1004 confirmed', 'Kaveri Krishi Seva Kendra confirmed your order for Neem Seed Kernel Extract.', 1.5, false],
    ['javaregowda', 'order.status.updated', 'Order ORD-MYS1022 delivered', 'Your cattle feed and vermicompost were delivered.', 7, true],
    ['sowmya', 'order.placed', 'Order ORD-MYS1021 placed', 'Payment received. Kaveri Krishi Seva Kendra will confirm your order shortly.', 1, false],
    ['mft', 'order.placed', 'New order ORD-MYS1024', 'Basavaraju K ordered 1 × Knapsack Sprayer – 16 L Manual (Cash on delivery).', 0.1, false],
    ['mft', 'inventory.low', 'Low stock: Power Tiller / Mini Cultivator – 7 HP', 'Only 3 left (reorder level 5).', 2, false],
    ['mft', 'review.created', 'New 4★ review on Power Tiller', 'Puttaswamy: “Powerful and easy to handle”', 6, true],
    ['hunsur', 'order.placed', 'New order ORD-MYS1018', 'Puttaswamy ordered 6 × Cattle Feed Pellets – Dairy Special.', 3, false],
    ['chamundi', 'inquiry.created', 'New inquiry from Sowmya R', 'Stock for rabi sowing – Hybrid Tomato Seeds – Arka Rakshak', 1, false],
  ];
  for (const [k, topic, subject, body, days, read] of N) {
    const c = ago(days, 12);
    await notif.inAppNotification.create({ data: { userId: ids[k], topic, subject, body, createdAt: c, readAt: read ? new Date(c.getTime() + 3600_000) : null } });
  }

  // ── Admin audit trail ──
  for (const [i, f] of FARMERS.filter((x) => !x.pending).entries()) {
    await auth.auditLog.create({ data: { actorId: admin.id, targetId: ids[f.key], action: 'KYC_APPROVE', metadata: { role: 'farmer', name: f.fullName, note: 'Aadhaar + RTC verified, name match 96%' }, createdAt: ago(87 - i * 6) } });
  }
  for (const [i, s] of SUPPLIERS.filter((x) => !x.pending).entries()) {
    await auth.auditLog.create({ data: { actorId: admin.id, targetId: ids[s.key], action: 'KYC_APPROVE', metadata: { role: 'supplier', name: s.companyName, note: 'GST and trade licence verified' }, createdAt: ago(79 - i * 5) } });
  }
  return ids;
}

try {
  if (process.argv.includes('--clean')) await clean();
  else {
    const ids = await seed();
    console.log('seeded:', Object.keys(ids).length, 'accounts');
  }
} finally {
  for (const c of [auth, farmerDb, supDb, mkt, notif]) await c.$disconnect();
}
