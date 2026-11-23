import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { DEFAULT_STATUSES } from '@/lib/defaultStatuses';
import { requireAuth } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';

async function seedStatuses() {
  await connectDB();
  const validNames = DEFAULT_STATUSES.map((d) => d.name);

  // Remove any legacy or old statuses not in the official 10
  await Status.deleteMany({ name: { $nin: validNames } });

  // Ensure all 10 statuses exist with correct order and values
  for (const def of DEFAULT_STATUSES) {
    await Status.findOneAndUpdate(
      { name: def.name },
      {
        $set: {
          color: def.color,
          order: def.order,
          isDefault: def.isDefault,
          isActive: true,
          whatsappMessage: def.whatsappMessage,
        },
      },
      { upsert: true }
    );
  }

  invalidateCache('statuses');
  invalidateCache('dashboard');

  const allStatuses = await Status.find({ isActive: true }).sort({ order: 1 });
  return { addedCount: allStatuses.length, allStatuses };
}

export async function GET(request: NextRequest) {
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    const { addedCount, allStatuses } = await seedStatuses();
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
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    const { addedCount, allStatuses } = await seedStatuses();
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
