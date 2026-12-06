import { PrismaClient } from '../../prisma/client/index.js';
import { databaseUrl } from '@agrilink/platform';

export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: databaseUrl(process.env.DATABASE_URL_NOTIFICATION)
    }
  }
});
export const NotificationLog = prisma.notificationLog;
export const InAppNotification = prisma.inAppNotification;
