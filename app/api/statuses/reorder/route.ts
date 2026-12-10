import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { requireAdmin } from '@/lib/apiMiddleware';
import { invalidateCache } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

export async function POST(request: NextRequest) {
  const { error, user } = await requireAdmin(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  try {
    await connectDB();
    const { statuses } = await request.json();
    if (!Array.isArray(statuses)) {
      return NextResponse.json({ error: 'Statuses array is required' }, { status: 400 });
    }

    const bulkOps = statuses.map((item: { _id: string; order?: number }, index: number) => ({
      updateOne: {
        filter: { _id: item._id, tenantId },
        update: { $set: { order: index + 1 } },
      },
    }));

    if (bulkOps.length > 0) {
      await Status.bulkWrite(bulkOps);
    }

    invalidateCache(`statuses:list:${tenantId}`);
    invalidateCache('dashboard');

    const updated = await Status.find({ tenantId }).sort({ order: 1 }).lean();
    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to reorder statuses';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
