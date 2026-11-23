import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { DEFAULT_STATUSES } from '@/lib/defaultStatuses';
import { requireAuth } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';

async function seedStatuses() {
  await connectDB();
  const existing = await Status.find();
  const existingNames = new Set(existing.map((s) => s.name.toLowerCase().trim()));

  let addedCount = 0;
  for (const def of DEFAULT_STATUSES) {
    if (!existingNames.has(def.name.toLowerCase().trim())) {
      const maxOrderDoc = await Status.findOne().sort({ order: -1 }).select('order').lean();
      const nextOrder = (maxOrderDoc?.order || 0) + 1;
      await Status.create({
        name: def.name,
        color: def.color,
        order: nextOrder,
        isDefault: def.isDefault,
        isActive: true,
        whatsappMessage: def.whatsappMessage,
      });
      existingNames.add(def.name.toLowerCase().trim());
      addedCount++;
    }
  }

  invalidateCache('statuses');
  invalidateCache('dashboard');

  const allStatuses = await Status.find({ isActive: true }).sort({ order: 1 });
  return { addedCount, allStatuses };
}

export async function GET(request: NextRequest) {
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    const { addedCount, allStatuses } = await seedStatuses();
    return NextResponse.json({
      success: true,
      message: `Default statuses verified (${addedCount} added).`,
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
      message: `Default statuses verified (${addedCount} added).`,
      addedCount,
      data: allStatuses,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to add default statuses');
  }
}
