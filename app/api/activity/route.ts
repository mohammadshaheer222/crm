import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Activity from '@/models/Activity';
import User from '@/models/User';
import Client from '@/models/Client';
import { requireAuth } from '@/lib/apiMiddleware';
import { isValidObjectId } from '@/lib/apiError';
import { getTenantId } from '@/lib/tenant';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get('clientId');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '30');

    const query: Record<string, unknown> = { tenantId };
    if (clientId) {
      if (isValidObjectId(clientId)) {
        query.clientId = clientId;
      } else {
        return NextResponse.json({ data: [], total: 0, page: 1, totalPages: 0 });
      }
    }

    const skip = (page - 1) * limit;
    const [activities, total] = await Promise.all([
      Activity.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('userId', 'name')
        .populate('clientId', 'name clientId')
        .lean(),
      Activity.countDocuments(query),
    ]);
    return NextResponse.json({ data: activities, total, page, totalPages: Math.ceil(total / limit) });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch activities' }, { status: 500 });
  }
}

