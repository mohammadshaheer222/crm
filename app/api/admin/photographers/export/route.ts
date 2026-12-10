import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Client from '@/models/Client';
import Status from '@/models/Status';
import Package from '@/models/Package';
import Requirement from '@/models/Requirement';
import Activity from '@/models/Activity';
import { requireSuperAdmin } from '@/lib/apiMiddleware';
import { isValidObjectId, handleApiError } from '@/lib/apiError';
import { resolveUserTenantId } from '@/lib/tenant';

async function exportTenantData(tenantId: string, adminUser: Record<string, unknown>) {
  const adminId = String(adminUser._id);
  const [teamMembers, clients, statuses, packages, requirements, activities] = await Promise.all([
    User.find({ parentAdminId: adminId }).lean(),
    Client.find({ tenantId }).lean(),
    Status.find({ tenantId }).lean(),
    Package.find({ tenantId }).lean(),
    Requirement.find({ tenantId }).lean(),
    Activity.find({ tenantId }).lean(),
  ]);

  return {
    tenantId,
    photographer: adminUser,
    teamMembers,
    counts: {
      teamMembers: teamMembers.length,
      clients: clients.length,
      statuses: statuses.length,
      packages: packages.length,
      requirements: requirements.length,
      activities: activities.length,
    },
    collections: {
      users: [adminUser, ...teamMembers],
      clients,
      statuses,
      packages,
      requirements,
      activities,
    },
  };
}

export async function GET(request: NextRequest) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const photographerId = searchParams.get('photographerId');
    const dateSlug = new Date().toISOString().split('T')[0];

    if (photographerId) {
      if (!isValidObjectId(photographerId)) {
        return NextResponse.json({ error: 'Invalid photographer ID' }, { status: 400 });
      }

      const targetUser = await User.findById(photographerId).lean();
      if (!targetUser || targetUser.role === 'superadmin') {
        return NextResponse.json({ error: 'Photographer not found' }, { status: 404 });
      }

      const tenantId = resolveUserTenantId(targetUser);
      const adminUser =
        targetUser.parentAdminId
          ? (await User.findById(targetUser.parentAdminId).lean()) || targetUser
          : targetUser;

      const exported = await exportTenantData(tenantId, adminUser as unknown as Record<string, unknown>);
      const safeName = String(adminUser.studioName || adminUser.name || 'photographer')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      const payload = {
        exportedAt: new Date().toISOString(),
        exportType: 'single_photographer',
        ...exported,
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="${safeName}-db-backup-${dateSlug}.json"`,
        },
      });
    }

    // Export all photographers separated by tenant
    const adminPhotographers = await User.find({ role: 'admin' }).sort({ createdAt: -1 }).lean();
    const photographersData = await Promise.all(
      adminPhotographers.map((adminUser) => {
        const tenantId = resolveUserTenantId(adminUser);
        return exportTenantData(tenantId, adminUser as unknown as Record<string, unknown>);
      })
    );

    const payload = {
      exportedAt: new Date().toISOString(),
      exportType: 'all_photographers',
      totalPhotographers: photographersData.length,
      photographers: photographersData,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="crm-all-photographers-db-backup-${dateSlug}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err, 'Failed to export photographer data');
  }
}
