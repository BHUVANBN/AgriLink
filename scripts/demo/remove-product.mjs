// Delete products by exact name (rehearsal leftovers), with their inventory logs and Cloudinary images.
//   node remove-product.mjs "Name" [--apply]
import { createRequire } from 'module';
import { client } from './env.mjs';
const cloudinary = createRequire(import.meta.url)('cloudinary').v2;
cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET });
const apply = process.argv.includes('--apply');
const name = process.argv.slice(2).find((a) => !a.startsWith('--'));
const sdb = await client('supplier', 'DATABASE_URL_SUPPLIER');
try {
  for (const p of await sdb.product.findMany({ where: { name } })) {
    const logs = await sdb.inventoryLog.count({ where: { productId: p.id } });
    console.log(p.id, p.status, `logs=${logs}`);
    if (!apply) continue;
    await sdb.inventoryLog.deleteMany({ where: { productId: p.id } });
    await sdb.product.delete({ where: { id: p.id } });
    await cloudinary.api.delete_resources_by_prefix(`agrilink/products/${p.id}`).catch((e) => console.log('cloudinary', e.message));
  }
} finally { await sdb.$disconnect(); }
