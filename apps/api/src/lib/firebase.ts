import admin from 'firebase-admin';
import { prisma } from './prisma.js';

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

export const messaging = admin.messaging();
export default admin;

/**
 * Send a web push notification to every device registered by a user.
 * Failures are logged and stale tokens are removed; notification delivery
 * never breaks the request that triggered it.
 */
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  url?: string,
): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { deletedAt: true, settings: true },
    });
    if (!user || user.deletedAt) return;

    const settings = user.settings as { notifications?: { push?: boolean } } | null;
    if (settings?.notifications?.push === false) return;

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId },
      select: { token: true },
    });
    if (subscriptions.length === 0) return;

    const result = await messaging.sendEach(
      subscriptions.map(({ token }) => ({
        token,
        notification: { title, body },
        data: { url: url || '' },
      })),
    );

    if (result.failureCount > 0) {
      const stale = subscriptions
        .filter((_, index) => !result.responses[index].success)
        .map(({ token }) => token);
      if (stale.length) {
        await prisma.pushSubscription.deleteMany({ where: { token: { in: stale } } });
      }
    }
  } catch (error) {
    console.error('[Push] Failed to send notification:', error);
  }
}
