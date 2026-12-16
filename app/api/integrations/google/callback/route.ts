import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import GoogleIntegration from '@/models/GoogleIntegration';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { verifyToken } from '@/lib/auth';
import {
  exchangeCodeForTokens,
  fetchGoogleUserEmail,
  getGoogleOAuthConfig,
  getRequestOrigin,
  syncAllBookedClientsForIntegration,
  verifyGoogleStateToken,
  verifyGoogleTxToken,
} from '@/lib/googleCalendar';

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const origin = getRequestOrigin(request);
  const code = url.searchParams.get('code');
  const stateParam = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');
  const txCookie = request.cookies.get('gcal-oauth-tx')?.value || '';

  const [stateData, txData] = await Promise.all([
    stateParam ? verifyGoogleStateToken(stateParam) : Promise.resolve(null),
    txCookie ? verifyGoogleTxToken(txCookie) : Promise.resolve(null),
  ]);

  const returnTo = stateData?.returnTo || '/calendar';
  const redirectWithCleanup = (status: string) => {
    const target = new URL(returnTo, origin);
    target.searchParams.set('gcal', status);
    const res = NextResponse.redirect(target.toString());
    res.cookies.delete('gcal-oauth-tx');
    return res;
  };

  if (oauthError) {
    return redirectWithCleanup('cancelled');
  }

  // Verify CSRF nonce binding between OAuth state and HTTP-only browser cookie
  if (!code || !stateData || !txData || stateData.nonce !== txData.nonce) {
    return redirectWithCleanup('error');
  }

  // Bind callback to currently authenticated session user if present
  const authCookie = request.cookies.get('auth-token')?.value;
  if (!authCookie) {
    return redirectWithCleanup('error');
  }
  const activeUser = await verifyToken(authCookie);
  if (!activeUser || activeUser.userId !== stateData.userId) {
    return redirectWithCleanup('error');
  }

  try {
    const cfg = await getGoogleOAuthConfig(origin);
    if (!cfg.configured) {
      return redirectWithCleanup('unconfigured');
    }

    const tokens = await exchangeCodeForTokens({
      code,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      redirectUri: cfg.redirectUri,
      codeVerifier: txData.codeVerifier,
    });

    const email = (await fetchGoogleUserEmail(tokens.accessToken)) || 'Google User';

    await connectDB();
    const existing = await GoogleIntegration.findOne({ userId: stateData.userId });
    const existingPlainRefresh = decryptSecret(existing?.refreshToken);

    const plainRefreshToken = tokens.refreshToken || existingPlainRefresh;
    if (!plainRefreshToken) {
      return redirectWithCleanup('error');
    }

    const integration = await GoogleIntegration.findOneAndUpdate(
      { userId: stateData.userId },
      {
        userId: stateData.userId,
        tenantId: stateData.tenantId,
        googleEmail: email,
        calendarId: existing?.calendarId || 'primary',
        calendarName: existing?.calendarName || 'Primary Calendar',
        accessToken: encryptSecret(tokens.accessToken),
        refreshToken: encryptSecret(plainRefreshToken),
        tokenExpiry: new Date(Date.now() + tokens.expiresIn * 1000),
        syncEnabled: true,
        syncScope: existing?.syncScope || 'studio',
        lastError: '',
      },
      { upsert: true, new: true }
    );

    if (integration) {
      await syncAllBookedClientsForIntegration(integration).catch((err) => {
        console.error('Initial Google Calendar sync failed:', err);
      });
    }

    return redirectWithCleanup('connected');
  } catch (err) {
    console.error('Google Calendar OAuth callback error:', err);
    return redirectWithCleanup('error');
  }
}
