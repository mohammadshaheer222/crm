import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { requireAuth, requireAdmin } from '@/lib/apiMiddleware';
import { ensureDefaultStatuses } from '@/lib/defaultStatuses';
import { getCached, setCached, invalidateCache } from '@/lib/serverCache';

const CACHE_KEY = 'statuses:list';

export async function GET(request: NextRequest) {
  const { error } = await requireAuth(request);
  if (error) return error;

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
    const count = await Status.countDocuments();
    let statuses;
    if (count === 0) {
      statuses = await ensureDefaultStatuses();
    } else {
      statuses = await Status.find({ isActive: true }).sort({ order: 1 });
    }
    setCached(CACHE_KEY, statuses, 15000); // 15s cache
    return NextResponse.json({ data: statuses }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Cache': 'MISS',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch statuses' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { error } = await requireAdmin(request);
  if (error) return error;
  try {
    await connectDB();
    const body = await request.json();
    const count = await Status.countDocuments();
    const status = await Status.create({
      ...body,
      whatsappMessage: body.whatsappMessage ? body.whatsappMessage.trim() : '',
      order: count + 1,
    });

    invalidateCache('statuses');
    invalidateCache('dashboard');

    return NextResponse.json({ data: status }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create status' }, { status: 500 });
  }
}
