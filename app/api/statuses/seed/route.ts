import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import Client from '@/models/Client';
import { DEFAULT_STATUSES } from '@/lib/defaultStatuses';
import { requireAuth } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

const LEGACY_STATUS_MAP: Record<string, string> = {
  active: 'Connected',
  open: 'Connected',
  pending: 'Not Responding',
  'follow-up': 'Shared Package & Details',
  'open deal': 'Shared Package & Details',
  'in progress': 'Shared Package & Details',
  'in review': 'Shared Package & Details',
  'in process': 'Shared Package & Details',
  confirmed: 'Booked',
  completed: 'Booked',
  cancelled: 'Lost',
  dead: 'Lost',
  'on hold': 'Not Responding',
};

async function seedStatuses(tenantId: string) {
  await connectDB();
  const validNames = DEFAULT_STATUSES.map((d) => d.name);

  // Ensure all default statuses exist with correct order and values for this tenant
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

  // Remap any clients pointing to legacy/non-default statuses before removing them
  const legacyStatuses = await Status.find({ tenantId, name: { $nin: validNames } }).lean();
  if (legacyStatuses.length > 0) {
    const newStatuses = await Status.find({ tenantId, name: { $in: validNames } }).lean();
    const byName = new Map(newStatuses.map((s) => [s.name, s._id]));
    const fallbackId = byName.get('New') || newStatuses[0]?._id;

    if (fallbackId) {
      for (const oldStatus of legacyStatuses) {
        const mappedName = LEGACY_STATUS_MAP[oldStatus.name.toLowerCase().trim()];
        const targetId = (mappedName && byName.get(mappedName)) || fallbackId;
        await Client.updateMany(
          { tenantId, status: oldStatus._id },
          { $set: { status: targetId } }
        );
      }
    }

    await Status.deleteMany({ tenantId, name: { $nin: validNames } });
  }

  invalidateCache(`statuses:list:${tenantId}`);
  invalidateCache(`clients:`);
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
