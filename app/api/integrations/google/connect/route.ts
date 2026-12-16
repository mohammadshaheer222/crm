import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { getTenantId } from '@/lib/tenant';
import {
  getGoogleOAuthConfig,
  getGoogleAuthUrl,
  signGoogleStateToken,
} from '@/lib/googleCalendar';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const origin = new URL(request.url).origin;
  const { searchParams } = new URL(request.url);
  const rawReturn = searchParams.get('returnTo') || '/calendar';
  const returnTo = rawReturn.startsWith('/') && !rawReturn.startsWith('//') ? rawReturn : '/calendar';

  const cfg = await getGoogleOAuthConfig(origin);
  if (!cfg.configured) {
    const fallbackUrl = new URL(returnTo, origin);
    fallbackUrl.searchParams.set('gcal', 'unconfigured');
    return NextResponse.redirect(fallbackUrl.toString());
  }

  const state = await signGoogleStateToken({
    userId: user.userId,
    tenantId: getTenantId(user),
    returnTo,
  });

  const authUrl = getGoogleAuthUrl({
    clientId: cfg.clientId,
    redirectUri: cfg.redirectUri,
    state,
  });

  return NextResponse.redirect(authUrl);
}
