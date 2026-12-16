import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { getTenantId } from '@/lib/tenant';
import { checkRateLimit } from '@/lib/rateLimit';
import { generatePkcePair } from '@/lib/crypto';
import {
  getGoogleOAuthConfig,
  getGoogleAuthUrl,
  getRequestOrigin,
  isUserGoogleCalendarAllowed,
  signGoogleStateToken,
  signGoogleTxToken,
} from '@/lib/googleCalendar';

export async function GET(request: NextRequest) {
  const rate = checkRateLimit(request, {
    windowMs: 5 * 60 * 1000,
    max: 15,
    keyPrefix: 'gcal-connect',
  });
  if (!rate.allowed && rate.response) return rate.response;

  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const origin = getRequestOrigin(request);
  const { searchParams } = new URL(request.url);
  const rawReturn = searchParams.get('returnTo') || '/calendar';
  const returnTo = rawReturn.startsWith('/') && !rawReturn.startsWith('//') ? rawReturn : '/calendar';

  const [cfg, userAllowed] = await Promise.all([
    getGoogleOAuthConfig(origin),
    isUserGoogleCalendarAllowed(user.userId),
  ]);
  if (!cfg.enabled || !userAllowed) {
    const fallbackUrl = new URL(returnTo, origin);
    fallbackUrl.searchParams.set('gcal', 'disabled');
    return NextResponse.redirect(fallbackUrl.toString());
  }
  if (!cfg.configured) {
    const fallbackUrl = new URL(returnTo, origin);
    fallbackUrl.searchParams.set('gcal', 'unconfigured');
    return NextResponse.redirect(fallbackUrl.toString());
  }

  const { verifier, challenge, nonce } = generatePkcePair();

  const [state, txCookieToken] = await Promise.all([
    signGoogleStateToken({
      userId: user.userId,
      tenantId: getTenantId(user),
      returnTo,
      nonce,
    }),
    signGoogleTxToken({
      nonce,
      codeVerifier: verifier,
    }),
  ]);

  const authUrl = getGoogleAuthUrl({
    clientId: cfg.clientId,
    redirectUri: cfg.redirectUri,
    state,
    codeChallenge: challenge,
  });

  const response = NextResponse.redirect(authUrl);
  response.cookies.set('gcal-oauth-tx', txCookieToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return response;
}
