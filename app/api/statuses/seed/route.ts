import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { DEFAULT_STATUSES } from '@/lib/defaultStatuses';
import { requireAuth } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

async function seedStatuses(tenantId: string) {
  await connectDB();
  const validNames = DEFAULT_STATUSES.map((d) => d.name);

  // Remove any legacy or old statuses not in the official 10 for this tenant
  await Status.deleteMany({ tenantId, name: { $nin: validNames } });

  // Ensure all 10 statuses exist with correct order and values for this tenant
  for (const def of DEFAULT_STATUSES) {
    try {
      await Status.findOneAndUpdate(
        { tenantId, name: def.name },
        {
          $set: {
            tenantId,
            color: def.color,
            order: def.order,
            isDefault: def.isDefault,
            isActive: true,
            whatsappMessage: def.whatsappMessage,
          },
        },
        { upsert: true }
      );
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        await Status.collection.dropIndex('name_1').catch(() => null);
        await Status.findOneAndUpdate(
          { tenantId, name: def.name },
          {
            $set: {
              tenantId,
              color: def.color,
              order: def.order,
              isDefault: def.isDefault,
              isActive: true,
              whatsappMessage: def.whatsappMessage,
            },
          },
          { upsert: true }
        );
      } else {
        throw err;
      }
    }
  }

  invalidateCache(`statuses:list:${tenantId}`);
  invalidateCache('dashboard');

  const allStatuses = await Status.find({ tenantId, isActive: true }).sort({ order: 1 });
  return { addedCount: allStatuses.length, allStatuses };
}

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  try {
    const { addedCount, allStatuses } = await seedStatuses(tenantId);
    return NextResponse.json({
      success: true,
      message: `Default statuses verified (${addedCount} total).`,
      addedCount,
      data: allStatuses,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to add default statuses');
  }
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  try {
    const { addedCount, allStatuses } = await seedStatuses(tenantId);
    return NextResponse.json({
      success: true,
      message: `Default statuses verified (${addedCount} total).`,
      addedCount,
      data: allStatuses,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to add default statuses');
  }
}
