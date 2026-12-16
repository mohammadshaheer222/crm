import { SignJWT, jwtVerify } from 'jose';
import { connectDB } from '@/lib/db';
import Client, { IClient, IEventProgram, IEventProgramGoogleSync } from '@/models/Client';
import Status from '@/models/Status';
import User from '@/models/User';
import GoogleIntegration, { IGoogleIntegration } from '@/models/GoogleIntegration';
import PlatformConfig from '@/models/PlatformConfig';
import { decryptSecret, encryptSecret } from '@/lib/crypto';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

function getStateSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || 'crm-studio-fallback-secret-development-key';
  return new TextEncoder().encode(secret);
}

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  configured: boolean;
  enabled: boolean;
  source: 'env' | 'db' | 'none';
}

export async function isUserGoogleCalendarAllowed(userId: string): Promise<boolean> {
  if (!userId) return true;
  await connectDB();
  const u = await User.findById(userId).select('googleCalendarEnabled').lean();
  return u ? u.googleCalendarEnabled !== false : true;
}

export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  if (forwardedHost) {
    const proto =
      forwardedProto ||
      (forwardedHost.startsWith('localhost') || forwardedHost.startsWith('127.0.0.1')
        ? 'http'
        : 'https');
    return `${proto}://${forwardedHost}`;
  }
  return url.origin;
}

export async function getGoogleOAuthConfig(requestOrigin?: string): Promise<GoogleOAuthConfig> {
  await connectDB();
  const dbCfg = await PlatformConfig.findOne({ key: 'default' }).lean();
  const enabled = dbCfg?.googleCalendarEnabled !== false;

  const envClientId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  const envClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || '';
  const envRedirect = process.env.GOOGLE_REDIRECT_URI?.trim() || '';
  const dynamicRedirect = requestOrigin ? `${requestOrigin}/api/integrations/google/callback` : '';

  if (envClientId && envClientSecret) {
    return {
      clientId: envClientId,
      clientSecret: envClientSecret,
      redirectUri: dynamicRedirect || envRedirect,
      configured: true,
      enabled,
      source: 'env',
    };
  }

  const dbClientId = dbCfg?.googleClientId?.trim() || '';
  const dbClientSecret = decryptSecret(dbCfg?.googleClientSecret?.trim() || '');
  const dbRedirect = dbCfg?.googleRedirectUri?.trim() || '';

  if (dbClientId && dbClientSecret) {
    return {
      clientId: dbClientId,
      clientSecret: dbClientSecret,
      redirectUri: dynamicRedirect || dbRedirect,
      configured: true,
      enabled,
      source: 'db',
    };
  }

  return {
    clientId: '',
    clientSecret: '',
    redirectUri: dynamicRedirect,
    configured: false,
    enabled,
    source: 'none',
  };
}

export interface GoogleStatePayload {
  userId: string;
  tenantId: string;
  returnTo: string;
  nonce: string;
}

export interface GoogleTxPayload {
  nonce: string;
  codeVerifier: string;
}

export async function signGoogleStateToken(payload: GoogleStatePayload): Promise<string> {
  return await new SignJWT({
    userId: payload.userId,
    tenantId: payload.tenantId,
    returnTo: payload.returnTo,
    nonce: payload.nonce,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(getStateSecret());
}

export async function verifyGoogleStateToken(token: string): Promise<GoogleStatePayload | null> {
  try {
    const { payload } = await jwtVerify(token, getStateSecret());
    if (!payload.userId || !payload.tenantId || !payload.nonce) return null;
    const rawReturn = typeof payload.returnTo === 'string' ? payload.returnTo : '/calendar';
    const safeReturn = rawReturn.startsWith('/') && !rawReturn.startsWith('//') ? rawReturn : '/calendar';
    return {
      userId: String(payload.userId),
      tenantId: String(payload.tenantId),
      returnTo: safeReturn,
      nonce: String(payload.nonce),
    };
  } catch {
    return null;
  }
}

export async function signGoogleTxToken(payload: GoogleTxPayload): Promise<string> {
  return await new SignJWT({
    nonce: payload.nonce,
    codeVerifier: payload.codeVerifier,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(getStateSecret());
}

export async function verifyGoogleTxToken(token: string): Promise<GoogleTxPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getStateSecret());
    if (!payload.nonce || !payload.codeVerifier) return null;
    return {
      nonce: String(payload.nonce),
      codeVerifier: String(payload.codeVerifier),
    };
  } catch {
    return null;
  }
}

export function getGoogleAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const qs = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: params.state,
    code_challenge: params.codeChallenge,
    code_challenge_method: 'S256',
  });
  return `${GOOGLE_AUTH_ENDPOINT}?${qs.toString()}`;
}

export async function exchangeCodeForTokens(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  codeVerifier?: string;
}) {
  const bodyParams: Record<string, string> = {
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
  };
  if (params.codeVerifier) {
    bodyParams.code_verifier = params.codeVerifier;
  }

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(bodyParams).toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Failed to exchange Google OAuth code');
  }
  return {
    accessToken: String(data.access_token),
    refreshToken: data.refresh_token ? String(data.refresh_token) : '',
    expiresIn: Number(data.expires_in) || 3600,
  };
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string> {
  const res = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return '';
  const data = await res.json();
  return typeof data.email === 'string' ? data.email : '';
}

export async function getValidAccessToken(
  integration: IGoogleIntegration
): Promise<string | null> {
  const plainAccess = decryptSecret(integration.accessToken);
  const plainRefresh = decryptSecret(integration.refreshToken);

  const now = Date.now();
  const expiryMs = integration.tokenExpiry ? new Date(integration.tokenExpiry).getTime() : 0;
  if (plainAccess && expiryMs - now > 60_000) {
    return plainAccess;
  }

  if (!plainRefresh) {
    return null;
  }

  const cfg = await getGoogleOAuthConfig();
  if (!cfg.configured) return null;

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: plainRefresh,
      grant_type: 'refresh_token',
    }).toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    integration.lastError = String(data.error_description || data.error || 'Token refresh failed').slice(0, 120);
    await integration.save().catch(() => {});
    return null;
  }

  const newPlainAccess = String(data.access_token);
  integration.accessToken = encryptSecret(newPlainAccess);
  integration.refreshToken = encryptSecret(plainRefresh);
  integration.tokenExpiry = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000);
  integration.lastError = '';
  await integration.save().catch(() => {});
  return newPlainAccess;
}

export async function revokeGoogleIntegrationTokens(integration: IGoogleIntegration): Promise<void> {
  const tokenToRevoke =
    decryptSecret(integration.refreshToken) || decryptSecret(integration.accessToken);
  if (!tokenToRevoke) return;

  await fetch(GOOGLE_REVOKE_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: tokenToRevoke }).toString(),
  }).catch(() => {});
}

export interface GoogleCalendarListItem {
  id: string;
  summary: string;
  primary?: boolean;
}

export async function listGoogleCalendars(
  integration: IGoogleIntegration
): Promise<GoogleCalendarListItem[]> {
  const token = await getValidAccessToken(integration);
  if (!token) return [];

  const res = await fetch(
    `${GOOGLE_CALENDAR_API}/users/me/calendarList?minAccessRole=writer`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return [];
  const data = await res.json();
  const items = Array.isArray(data.items) ? data.items : [];
  return items.map((item: { id?: string; summary?: string; primary?: boolean }) => ({
    id: String(item.id || 'primary'),
    summary: String(item.summary || 'Calendar'),
    primary: Boolean(item.primary),
  }));
}

export function isBookedStatusName(statusName?: string): boolean {
  if (!statusName) return false;
  return /\b(booked|confirmed)\b/i.test(statusName.trim());
}

function addOneDayISO(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function buildGoogleEventPayload(client: IClient, day: { date: string; program?: string }) {
  const clientTitle = client.name?.trim() || client.phone?.trim() || client.clientId || 'Booked Shoot';
  const programLabel = day.program?.trim();
  const summary = programLabel ? `${clientTitle} — ${programLabel}` : `${clientTitle} (Booked)`;
  const location = Array.from(
    new Set([client.location?.trim(), client.district?.trim()].filter(Boolean))
  ).join(', ');

  const descLines: string[] = [];
  if (client.clientId) descLines.push(`Lead ID: ${client.clientId}`);
  if (programLabel) descLines.push(`Program: ${programLabel}`);
  if (client.phone) descLines.push(`Phone: ${client.phone}`);
  if (location) descLines.push(`Venue / District: ${location}`);
  if (client.workPrice && client.workPrice > 0) {
    descLines.push(`Package Price: ₹${client.workPrice.toLocaleString('en-IN')}`);
    if (client.advancePaid && client.advancePaid > 0) {
      descLines.push(`Advance Paid: ₹${client.advancePaid.toLocaleString('en-IN')}`);
    }
  }
  if (client.packageDetails?.trim()) {
    descLines.push('', `Package Details:`, client.packageDetails.trim());
  }

  return {
    summary,
    location: location || undefined,
    description: descLines.join('\n'),
    start: { date: day.date },
    end: { date: addOneDayISO(day.date) },
    colorId: '10',
  };
}

async function deleteGoogleEvent(
  integration: IGoogleIntegration,
  calendarId: string,
  eventId: string
) {
  const token = await getValidAccessToken(integration);
  if (!token || !eventId) return;
  const encodedCal = encodeURIComponent(calendarId || 'primary');
  const encodedEv = encodeURIComponent(eventId);
  await fetch(`${GOOGLE_CALENDAR_API}/calendars/${encodedCal}/events/${encodedEv}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

async function upsertGoogleEvent(
  integration: IGoogleIntegration,
  existingEventId: string | undefined,
  existingCalendarId: string | undefined,
  payload: ReturnType<typeof buildGoogleEventPayload>
): Promise<{ eventId: string; calendarId: string } | null> {
  const token = await getValidAccessToken(integration);
  if (!token) return null;

  const targetCal = integration.calendarId || 'primary';
  const encodedTargetCal = encodeURIComponent(targetCal);

  // If user switched target calendars, remove old event from previous calendar first
  if (existingEventId && existingCalendarId && existingCalendarId !== targetCal) {
    await deleteGoogleEvent(integration, existingCalendarId, existingEventId);
    existingEventId = undefined;
  }

  if (existingEventId) {
    const patchRes = await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/${encodedTargetCal}/events/${encodeURIComponent(existingEventId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );
    if (patchRes.ok) {
      const data = await patchRes.json();
      return { eventId: String(data.id || existingEventId), calendarId: targetCal };
    }
    if (patchRes.status !== 404 && patchRes.status !== 410) {
      const errText = await patchRes.text().catch(() => '');
      integration.lastError = `Sync failed (${patchRes.status}): ${errText.slice(0, 120)}`;
      await integration.save().catch(() => {});
      return null;
    }
  }

  const createRes = await fetch(
    `${GOOGLE_CALENDAR_API}/calendars/${encodedTargetCal}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );
  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    integration.lastError = `Create failed (${createRes.status}): ${errText.slice(0, 120)}`;
    await integration.save().catch(() => {});
    return null;
  }

  const created = await createRes.json();
  integration.lastSyncedAt = new Date();
  integration.lastError = '';
  await integration.save().catch(() => {});
  return { eventId: String(created.id), calendarId: targetCal };
}

function getNormalizedClientDays(client: IClient): IEventProgram[] {
  if (Array.isArray(client.eventPrograms) && client.eventPrograms.length > 0) {
    return client.eventPrograms
      .filter((ep) => ep?.date && ep.date.trim())
      .map((ep) => ({
        date: ep.date.trim(),
        program: ep.program?.trim() || '',
        googleEvents: Array.isArray(ep.googleEvents) ? ep.googleEvents : [],
      }));
  }
  const rawDates =
    Array.isArray(client.dates) && client.dates.length > 0
      ? client.dates
      : client.date
      ? [client.date]
      : [];
  return rawDates
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => ({ date: d, program: '', googleEvents: [] }));
}

function integrationMatchesClient(integration: IGoogleIntegration, client: IClient): boolean {
  if (!integration.syncEnabled) return false;
  if (integration.syncScope !== 'own') return true;
  const createdByStr = client.createdBy ? String(client.createdBy) : '';
  const assignedToStr = client.assignedTo ? String(client.assignedTo) : '';
  return createdByStr === integration.userId || assignedToStr === integration.userId;
}

export async function syncClientToGoogleCalendars(
  client: IClient,
  statusName: string,
  tenantId: string,
  options?: {
    forceRemove?: boolean;
    skipSave?: boolean;
    previousEventPrograms?: IEventProgram[];
  }
): Promise<{ syncedUsers: number; removedEvents: number }> {
  if (!tenantId) return { syncedUsers: 0, removedEvents: 0 };

  const cfg = await getGoogleOAuthConfig();
  if (!cfg.enabled && !options?.forceRemove) {
    return { syncedUsers: 0, removedEvents: 0 };
  }

  await connectDB();
  const integrations = await GoogleIntegration.find({ tenantId });
  const days = getNormalizedClientDays(client);

  const integrationByUser = new Map(integrations.map((i) => [i.userId, i]));

  // Clean up any events from dates that were removed from eventPrograms
  if (Array.isArray(options?.previousEventPrograms) && options.previousEventPrograms.length > 0) {
    const newDatesSet = new Set(days.map((d) => d.date));
    for (const prevDay of options.previousEventPrograms) {
      if (!newDatesSet.has(prevDay.date)) {
        for (const ge of prevDay.googleEvents || []) {
          const integ = integrationByUser.get(ge.userId);
          if (integ && ge.eventId) {
            await deleteGoogleEvent(
              integ,
              ge.calendarId || integ.calendarId || 'primary',
              ge.eventId
            );
          }
        }
      }
    }
  }

  const shouldHaveEvents =
    !options?.forceRemove && !client.isArchived && isBookedStatusName(statusName) && days.length > 0;

  if (!shouldHaveEvents) {
    // Delete all tracked Google Calendar events for this client
    let removedEvents = 0;

    for (const day of days) {
      for (const ge of day.googleEvents || []) {
        const integ = integrationByUser.get(ge.userId);
        if (integ && ge.eventId) {
          await deleteGoogleEvent(integ, ge.calendarId || integ.calendarId || 'primary', ge.eventId);
          removedEvents++;
        }
      }
      day.googleEvents = [];
    }

    if (!options?.skipSave && Array.isArray(client.eventPrograms) && client.eventPrograms.length > 0) {
      client.eventPrograms = client.eventPrograms.map((ep) => ({
        date: ep.date,
        program: ep.program || '',
        googleEvents: [],
      }));
      await client.save().catch(() => {});
    }

    return { syncedUsers: 0, removedEvents };
  }

  if (integrations.length === 0) {
    return { syncedUsers: 0, removedEvents: 0 };
  }

  const rawActiveIntegrations = integrations.filter((i) => integrationMatchesClient(i, client));
  const integrationUserIds = rawActiveIntegrations.map((i) => i.userId).filter(Boolean);
  const enabledUsers =
    integrationUserIds.length > 0
      ? await User.find({ _id: { $in: integrationUserIds } })
          .select('_id googleCalendarEnabled')
          .lean()
      : [];
  const disabledUserIds = new Set(
    enabledUsers.filter((u) => u.googleCalendarEnabled === false).map((u) => String(u._id))
  );
  const activeIntegrations = rawActiveIntegrations.filter((i) => !disabledUserIds.has(i.userId));
  const activeUserIds = new Set(activeIntegrations.map((i) => i.userId));

  let syncedUsersCount = 0;
  let removedEvents = 0;

  const updatedPrograms: IEventProgram[] = [];

  for (const day of days) {
    const existingByUser = new Map<string, IEventProgramGoogleSync>(
      (day.googleEvents || []).map((ge) => [ge.userId, ge])
    );

    // Clean up events for users who paused/disconnected or changed scope
    for (const [uid, ge] of existingByUser.entries()) {
      if (!activeUserIds.has(uid)) {
        const integ = integrationByUser.get(uid);
        if (integ && ge.eventId) {
          await deleteGoogleEvent(integ, ge.calendarId || integ.calendarId || 'primary', ge.eventId);
          removedEvents++;
        }
      }
    }

    const nextGoogleEvents: IEventProgramGoogleSync[] = [];
    const payload = buildGoogleEventPayload(client, day);

    for (const integ of activeIntegrations) {
      const prev = existingByUser.get(integ.userId);
      const result = await upsertGoogleEvent(
        integ,
        prev?.eventId,
        prev?.calendarId,
        payload
      );
      if (result) {
        nextGoogleEvents.push({
          userId: integ.userId,
          eventId: result.eventId,
          calendarId: result.calendarId,
        });
        syncedUsersCount++;
      } else if (prev) {
        nextGoogleEvents.push(prev);
      }
    }

    updatedPrograms.push({
      date: day.date,
      program: day.program || '',
      googleEvents: nextGoogleEvents,
    });
  }

  if (!options?.skipSave) {
    client.eventPrograms = updatedPrograms;
    await client.save().catch(() => {});
  }

  return { syncedUsers: syncedUsersCount, removedEvents };
}

export async function syncAllBookedClientsForIntegration(
  integration: IGoogleIntegration
): Promise<{ syncedLeads: number; totalEvents: number }> {
  await connectDB();
  const bookedStatuses = await Status.find({
    tenantId: integration.tenantId,
    name: { $regex: /\b(booked|confirmed)\b/i },
  })
    .select('_id name')
    .lean();

  if (bookedStatuses.length === 0) {
    return { syncedLeads: 0, totalEvents: 0 };
  }

  const statusNameById = new Map(bookedStatuses.map((s) => [String(s._id), s.name]));
  const clients = await Client.find({
    tenantId: integration.tenantId,
    isArchived: { $ne: true },
    status: { $in: bookedStatuses.map((s) => s._id) },
    $or: [
      { date: { $exists: true, $nin: ['', null] } },
      { 'dates.0': { $exists: true, $nin: ['', null] } },
      { 'eventPrograms.0.date': { $exists: true, $nin: ['', null] } },
    ],
  });

  let syncedLeads = 0;
  let totalEvents = 0;

  for (const client of clients) {
    const statusName = statusNameById.get(String(client.status)) || 'Booked';
    const res = await syncClientToGoogleCalendars(client, statusName, integration.tenantId);
    if (res.syncedUsers > 0) {
      syncedLeads++;
      totalEvents += res.syncedUsers;
    }
  }

  integration.lastSyncedAt = new Date();
  await integration.save().catch(() => {});
  return { syncedLeads, totalEvents };
}
