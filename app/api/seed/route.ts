import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { requireAdmin } from '@/lib/apiMiddleware';
import { verifyToken } from '@/lib/auth';
import { getTenantId } from '@/lib/tenant';
import { handleApiError } from '@/lib/apiError';
import { DEFAULT_STATUSES, ensureDefaultStatuses } from '@/lib/defaultStatuses';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true';

    const token = request.cookies.get('auth-token')?.value;
    const authUser = token ? await verifyToken(token) : null;
    const tenantId = authUser ? getTenantId(authUser) : undefined;
    const filter = tenantId ? { tenantId } : {};

    const count = await Status.countDocuments(filter);
    if (count === 0) {
      await ensureDefaultStatuses(tenantId);
      return NextResponse.json({ message: 'Statuses seeded successfully', seeded: true });
    }

    if (force) {
      // Security: Force re-seeding / template overwriting requires admin credentials
      const { error } = await requireAdmin(request);
      if (error) return error;

      for (const def of DEFAULT_STATUSES) {
        await Status.findOneAndUpdate(
          { ...filter, name: def.name },
          {
            $set: {
              ...(tenantId ? { tenantId } : {}),
              color: def.color,
              order: def.order,
              whatsappMessage: def.whatsappMessage,
            },
          },
          { upsert: true }
        );
      }
      return NextResponse.json({
        message: 'Statuses updated with default WhatsApp templates',
        updated: true,
      });
    }

    return NextResponse.json({ message: 'Already seeded', seeded: false });
  } catch (err: unknown) {
    return handleApiError(err, 'Seed execution failed');
  }
}
