import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import GoogleIntegration from '@/models/GoogleIntegration';
import {
  getGoogleOAuthConfig,
  listGoogleCalendars,
} from '@/lib/googleCalendar';
import { handleApiError } from '@/lib/apiError';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const origin = new URL(request.url).origin;
    const [cfg, integration] = await Promise.all([
      getGoogleOAuthConfig(origin),
      connectDB().then(() => GoogleIntegration.findOne({ userId: user.userId })),
    ]);

    if (!integration) {
      return NextResponse.json({
        configured: cfg.configured,
        enabled: cfg.enabled,
        connected: false,
        calendars: [],
      });
    }

    const { searchParams } = new URL(request.url);
    const includeCalendars = searchParams.get('calendars') === 'true';
    const calendars = includeCalendars && cfg.enabled ? await listGoogleCalendars(integration) : [];

    return NextResponse.json({
      configured: cfg.configured,
      enabled: cfg.enabled,
      connected: true,
      googleEmail: integration.googleEmail,
      calendarId: integration.calendarId,
      calendarName: integration.calendarName,
      syncEnabled: integration.syncEnabled,
      syncScope: integration.syncScope,
      lastSyncedAt: integration.lastSyncedAt || null,
      lastError: integration.lastError || '',
      calendars,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to fetch Google Calendar status');
  }
}

export async function PATCH(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    await connectDB();
    const body = await request.json();
    const integration = await GoogleIntegration.findOne({ userId: user.userId });
    if (!integration) {
      return NextResponse.json({ error: 'Google Calendar is not connected' }, { status: 404 });
    }

    if (typeof body.syncEnabled === 'boolean') {
      integration.syncEnabled = body.syncEnabled;
    }
    if (body.syncScope === 'studio' || body.syncScope === 'own') {
      integration.syncScope = body.syncScope;
    }
    if (typeof body.calendarId === 'string' && body.calendarId.trim()) {
      integration.calendarId = body.calendarId.trim();
    }
    if (typeof body.calendarName === 'string' && body.calendarName.trim()) {
      integration.calendarName = body.calendarName.trim();
    }

    await integration.save();

    return NextResponse.json({
      connected: true,
      googleEmail: integration.googleEmail,
      calendarId: integration.calendarId,
      calendarName: integration.calendarName,
      syncEnabled: integration.syncEnabled,
      syncScope: integration.syncScope,
      lastSyncedAt: integration.lastSyncedAt || null,
      lastError: integration.lastError || '',
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update Google Calendar settings');
  }
}
