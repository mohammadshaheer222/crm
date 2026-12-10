import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import { requireAuth } from '@/lib/apiMiddleware';
import { getCached, setCached } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  const CACHE_KEY = `dashboard:recent-clients:${tenantId}`;

  const cached = getCached<unknown[]>(CACHE_KEY);
  if (cached) {
    return NextResponse.json({ data: cached }, {
      headers: {
        'Cache-Control': 'private, s-maxage=5, stale-while-revalidate=15',
        'X-Cache': 'HIT',
      },
    });
  }

  try {
    await connectDB();
    const clients = await Client.find({ tenantId, isArchived: false })
      .select('-notes')
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('status', 'name color whatsappMessage')
      .lean();

    setCached(CACHE_KEY, clients, 10000);

    return NextResponse.json({ data: clients }, {
      headers: {
        'Cache-Control': 'private, s-maxage=5, stale-while-revalidate=15',
        'X-Cache': 'MISS',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch recent clients' }, { status: 500 });
  }
}

