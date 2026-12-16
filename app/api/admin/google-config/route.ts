import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import PlatformConfig from '@/models/PlatformConfig';
import { getGoogleOAuthConfig } from '@/lib/googleCalendar';
import { encryptSecret } from '@/lib/crypto';
import { checkRateLimit } from '@/lib/rateLimit';
import { handleApiError } from '@/lib/apiError';

export async function GET(request: NextRequest) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    const origin = new URL(request.url).origin;
    const cfg = await getGoogleOAuthConfig(origin);
    return NextResponse.json({
      configured: cfg.configured,
      enabled: cfg.enabled,
      source: cfg.source,
      clientId: cfg.source === 'db' ? cfg.clientId : cfg.clientId ? `${cfg.clientId.slice(0, 12)}...` : '',
      hasSecret: Boolean(cfg.clientSecret),
      redirectUri: cfg.redirectUri || `${origin}/api/integrations/google/callback`,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to read Google Calendar config');
  }
}

export async function PUT(request: NextRequest) {
  const rate = checkRateLimit(request, {
    windowMs: 5 * 60 * 1000,
    max: 10,
    keyPrefix: 'admin-gcal-config',
  });
  if (!rate.allowed && rate.response) return rate.response;

  const { error, user } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const body = await request.json();
    const clientId = typeof body.clientId === 'string' ? body.clientId.trim() : '';
    const clientSecret = typeof body.clientSecret === 'string' ? body.clientSecret.trim() : '';
    const redirectUri = typeof body.redirectUri === 'string' ? body.redirectUri.trim() : '';
    const hasEnabled = typeof body.enabled === 'boolean';

    if (!clientId) {
      return NextResponse.json({ error: 'Google Client ID is required' }, { status: 400 });
    }

    const existing = await PlatformConfig.findOne({ key: 'default' });
    const finalEncryptedSecret = clientSecret
      ? encryptSecret(clientSecret)
      : existing?.googleClientSecret
      ? encryptSecret(existing.googleClientSecret)
      : '';

    if (!finalEncryptedSecret) {
      return NextResponse.json({ error: 'Google Client Secret is required' }, { status: 400 });
    }

    const enabledValue = hasEnabled
      ? body.enabled
      : existing?.googleCalendarEnabled !== false;

    await PlatformConfig.findOneAndUpdate(
      { key: 'default' },
      {
        key: 'default',
        googleCalendarEnabled: enabledValue,
        googleClientId: clientId,
        googleClientSecret: finalEncryptedSecret,
        googleRedirectUri: redirectUri || existing?.googleRedirectUri || '',
        updatedBy: user?.userId,
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      configured: true,
      enabled: enabledValue,
      message: 'Encrypted Google OAuth credentials saved securely.',
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to save Google Calendar config');
  }
}

export async function PATCH(request: NextRequest) {
  const { error, user } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const body = await request.json();
    if (typeof body.enabled !== 'boolean') {
      return NextResponse.json({ error: 'Invalid enabled value' }, { status: 400 });
    }

    await PlatformConfig.findOneAndUpdate(
      { key: 'default' },
      {
        key: 'default',
        googleCalendarEnabled: body.enabled,
        updatedBy: user?.userId,
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      enabled: body.enabled,
      message: body.enabled
        ? 'Google Calendar button enabled for all studios'
        : 'Google Calendar button disabled across CRM',
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to toggle Google Calendar status');
  }
}
