// Remove orders completely (rehearsal leftovers): marketplace order, the supplier's
// copy, stock decrements (restored), daily analytics, and related notifications.
//   node remove-orders.mjs ORD-XXXX ...            → dry run
//   node remove-orders.mjs ORD-XXXX ... --apply
import { client } from './env.mjs';
const apply = process.argv.includes('--apply');
const nums = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mkt = await client('marketplace', 'DATABASE_URL_MARKETPLACE');
const sdb = await client('supplier', 'DATABASE_URL_SUPPLIER');
const ndb = await client('notification', 'DATABASE_URL_NOTIFICATION');
try {
  for (const n of nums) {
    const o = await mkt.order.findUnique({ where: { orderNumber: n } });
    const so = await sdb.supplierOrder.findUnique({ where: { orderNumber: n } });
    const logs = await sdb.inventoryLog.findMany({ where: { notes: { contains: n } } });
    const notifWhere = { OR: [{ subject: { contains: n } }, { body: { contains: n } }] };
    const inApp = await ndb.inAppNotification.count({ where: notifWhere });
    const nlog = await ndb.notificationLog.count({ where: { subject: { contains: n } } });
    console.log(`${n}: order=${!!o} supplierOrder=${!!so} invLogs=${logs.length} inApp=${inApp} mailLog=${nlog}`);
    if (!apply) continue;
    for (const l of logs) {
      await sdb.product.update({ where: { id: l.productId }, data: { stockQuantity: { increment: -l.change } } });
      await sdb.inventoryLog.delete({ where: { id: l.id } });
    }
    if (so) {
      const day = new Date(so.createdAt); day.setHours(0, 0, 0, 0);
      await sdb.dailyAnalytics.updateMany({ where: { supplierId: so.supplierId, date: day }, data: { revenuePaise: { decrement: so.totalPaise }, orderCount: { decrement: 1 } } });
      await sdb.supplierOrder.delete({ where: { id: so.id } });
    }
    if (o) {
      await mkt.review.deleteMany({ where: { orderId: o.id } });
      await mkt.order.delete({ where: { id: o.id } });
    }
    await ndb.inAppNotification.deleteMany({ where: notifWhere });
    await ndb.notificationLog.deleteMany({ where: { subject: { contains: n } } });
  }
} finally {
  for (const c of [mkt, sdb, ndb]) await c.$disconnect();
}
