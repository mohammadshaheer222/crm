import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { requireAuth, requireAdmin } from '@/lib/apiMiddleware';
import { ensureDefaultStatuses } from '@/lib/defaultStatuses';
import { getCached, setCached, invalidateCache } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  const CACHE_KEY = `statuses:list:${tenantId}`;

  const cached = getCached<unknown[]>(CACHE_KEY);
  if (cached) {
    return NextResponse.json({ data: cached }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Cache': 'HIT',
      },
    });
  }

  try {
    await connectDB();
    const count = await Status.countDocuments({ tenantId });
    let statuses;
    if (count === 0) {
      statuses = await ensureDefaultStatuses(tenantId);
    } else {
      statuses = await Status.find({ tenantId, isActive: { $ne: false } }).sort({ order: 1 }).lean();
      if (statuses.length === 0) {
        statuses = await ensureDefaultStatuses(tenantId);
      }
    }
    if (statuses && statuses.length > 0) {
      setCached(CACHE_KEY, statuses, 15000); // 15s cache
    }
    return NextResponse.json({ data: statuses }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Cache': 'MISS',
      },
    });
  } catch (err: unknown) {
    console.error('GET /api/statuses error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch statuses' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAdmin(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    await connectDB();
    const body = await request.json();
    const count = await Status.countDocuments({ tenantId });
    const status = await Status.create({
      ...body,
      tenantId,
      whatsappMessage: body.whatsappMessage ? body.whatsappMessage.trim() : '',
      order: count + 1,
    });

    invalidateCache(`statuses:list:${tenantId}`);
    invalidateCache(`dashboard:`);

    return NextResponse.json({ data: status }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create status' }, { status: 500 });
  }
}
