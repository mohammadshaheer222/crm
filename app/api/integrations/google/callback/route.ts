import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import GoogleIntegration from '@/models/GoogleIntegration';
import {
  exchangeCodeForTokens,
  fetchGoogleUserEmail,
  getGoogleOAuthConfig,
  syncAllBookedClientsForIntegration,
  verifyGoogleStateToken,
} from '@/lib/googleCalendar';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get('code');
  const stateParam = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  const stateData = stateParam ? await verifyGoogleStateToken(stateParam) : null;
  const returnTo = stateData?.returnTo || '/calendar';
  const redirectTarget = new URL(returnTo, origin);

  if (oauthError) {
    redirectTarget.searchParams.set('gcal', 'cancelled');
    return NextResponse.redirect(redirectTarget.toString());
  }

  if (!code || !stateData) {
    redirectTarget.searchParams.set('gcal', 'error');
    return NextResponse.redirect(redirectTarget.toString());
  }

  try {
    const cfg = await getGoogleOAuthConfig(origin);
    if (!cfg.configured) {
      redirectTarget.searchParams.set('gcal', 'unconfigured');
      return NextResponse.redirect(redirectTarget.toString());
    }

    const tokens = await exchangeCodeForTokens({
      code,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      redirectUri: cfg.redirectUri,
    });

    const email = (await fetchGoogleUserEmail(tokens.accessToken)) || 'Google User';

    await connectDB();
    const existing = await GoogleIntegration.findOne({ userId: stateData.userId });

    const refreshToken = tokens.refreshToken || existing?.refreshToken || '';
    if (!refreshToken) {
      redirectTarget.searchParams.set('gcal', 'error');
      return NextResponse.redirect(redirectTarget.toString());
    }

    const integration = await GoogleIntegration.findOneAndUpdate(
      { userId: stateData.userId },
      {
        userId: stateData.userId,
        tenantId: stateData.tenantId,
        googleEmail: email,
        calendarId: existing?.calendarId || 'primary',
        calendarName: existing?.calendarName || 'Primary Calendar',
        accessToken: tokens.accessToken,
        refreshToken,
        tokenExpiry: new Date(Date.now() + tokens.expiresIn * 1000),
        syncEnabled: true,
        syncScope: existing?.syncScope || 'studio',
        lastError: '',
      },
      { upsert: true, new: true }
    );

    // Sync existing Booked leads immediately in real time on connect
    if (integration) {
      await syncAllBookedClientsForIntegration(integration).catch((err) => {
        console.error('Initial Google Calendar sync failed:', err);
      });
    }

    redirectTarget.searchParams.set('gcal', 'connected');
    return NextResponse.redirect(redirectTarget.toString());
  } catch (err) {
    console.error('Google Calendar OAuth callback error:', err);
    redirectTarget.searchParams.set('gcal', 'error');
    return NextResponse.redirect(redirectTarget.toString());
  }
}
