import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { requireSuperAdmin } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';

export async function GET(request: NextRequest) {
  const { error, user: adminAuth } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const superAdmin = await User.findOne({
      ...(adminAuth?.userId ? { _id: adminAuth.userId } : {}),
      role: 'superadmin',
    })
      .select('name email avatarUrl role')
      .lean();

    return NextResponse.json({
      data: superAdmin || {
        name: adminAuth?.name || 'Super Admin',
        email: adminAuth?.email || '',
        avatarUrl: '',
      },
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to fetch super admin profile');
  }
}

export async function PATCH(request: NextRequest) {
  const { error, user: adminAuth } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const body = await request.json();

    const superAdmin = await User.findOne({
      ...(adminAuth?.userId ? { _id: adminAuth.userId } : {}),
      role: 'superadmin',
    });

    if (!superAdmin) {
      return NextResponse.json({ error: 'Super Admin not found' }, { status: 404 });
    }

    if (typeof body.avatarUrl === 'string') {
      superAdmin.avatarUrl = body.avatarUrl.trim() || undefined;
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      superAdmin.name = body.name.trim();
    }

    await superAdmin.save();

    return NextResponse.json({
      data: {
        _id: superAdmin._id.toString(),
        name: superAdmin.name,
        email: superAdmin.email,
        avatarUrl: superAdmin.avatarUrl || '',
      },
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update super admin profile');
  }
}
