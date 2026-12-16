import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import GoogleIntegration from '@/models/GoogleIntegration';
import {
  getGoogleOAuthConfig,
  getRequestOrigin,
  isUserGoogleCalendarAllowed,
  syncAllBookedClientsForIntegration,
} from '@/lib/googleCalendar';
import { checkRateLimit } from '@/lib/rateLimit';
import { handleApiError } from '@/lib/apiError';

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(request, {
    windowMs: 5 * 60 * 1000,
    max: 5,
    keyPrefix: 'gcal-sync-all',
    message: 'Please wait a few minutes before running another full sync.',
  });
  if (!rate.allowed && rate.response) return rate.response;

  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const [cfg, userAllowed] = await Promise.all([
      getGoogleOAuthConfig(getRequestOrigin(request)),
      isUserGoogleCalendarAllowed(user.userId),
    ]);
    if (!cfg.enabled || !userAllowed) {
      return NextResponse.json(
        { error: 'Google Calendar is currently disabled by administrator' },
        { status: 403 }
      );
    }

    await connectDB();
    const integration = await GoogleIntegration.findOne({ userId: user.userId });
    if (!integration) {
      return NextResponse.json({ error: 'Google Calendar is not connected' }, { status: 400 });
    }

    const result = await syncAllBookedClientsForIntegration(integration);
    return NextResponse.json({
      success: true,
      syncedLeads: result.syncedLeads,
      totalEvents: result.totalEvents,
      lastSyncedAt: integration.lastSyncedAt || new Date(),
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to sync booked shoots to Google Calendar');
  }
}
