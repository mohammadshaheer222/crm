import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import GoogleIntegration from '@/models/GoogleIntegration';
import { syncAllBookedClientsForIntegration } from '@/lib/googleCalendar';
import { handleApiError } from '@/lib/apiError';

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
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
