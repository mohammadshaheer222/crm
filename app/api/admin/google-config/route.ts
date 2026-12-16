import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import PlatformConfig from '@/models/PlatformConfig';
import { getGoogleOAuthConfig } from '@/lib/googleCalendar';
import { handleApiError } from '@/lib/apiError';

export async function GET(request: NextRequest) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    const origin = new URL(request.url).origin;
    const cfg = await getGoogleOAuthConfig(origin);
    return NextResponse.json({
      configured: cfg.configured,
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
  const { error, user } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const body = await request.json();
    const clientId = typeof body.clientId === 'string' ? body.clientId.trim() : '';
    const clientSecret = typeof body.clientSecret === 'string' ? body.clientSecret.trim() : '';
    const redirectUri = typeof body.redirectUri === 'string' ? body.redirectUri.trim() : '';

    if (!clientId) {
      return NextResponse.json({ error: 'Google Client ID is required' }, { status: 400 });
    }

    const existing = await PlatformConfig.findOne({ key: 'default' });
    const finalSecret = clientSecret || existing?.googleClientSecret || '';
    if (!finalSecret) {
      return NextResponse.json({ error: 'Google Client Secret is required' }, { status: 400 });
    }

    await PlatformConfig.findOneAndUpdate(
      { key: 'default' },
      {
        key: 'default',
        googleClientId: clientId,
        googleClientSecret: finalSecret,
        googleRedirectUri: redirectUri || existing?.googleRedirectUri || '',
        updatedBy: user?.userId,
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      configured: true,
      message: 'Google OAuth credentials saved. All studio users can now connect with 1 click.',
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to save Google Calendar config');
  }
}
