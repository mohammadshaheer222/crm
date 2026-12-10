import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Activity from '@/models/Activity';
import Payment from '@/models/Payment';
import Project from '@/models/Project';
import { requireAuth } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

async function clearAllLeads(tenantId: string) {
  await connectDB();
  const clientsRes = await Client.deleteMany({ tenantId });
  const activitiesRes = await Activity.deleteMany({ tenantId, clientId: { $exists: true } });
  const paymentsRes = await Payment.deleteMany({});
  const projectsRes = await Project.deleteMany({});
  invalidateCache();

  return {
    deletedClientsCount: clientsRes.deletedCount,
    deletedActivitiesCount: activitiesRes.deletedCount,
    deletedPaymentsCount: paymentsRes.deletedCount,
    deletedProjectsCount: projectsRes.deletedCount,
  };
}

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  try {
    const stats = await clearAllLeads(getTenantId(user));
    return NextResponse.json({
      success: true,
      message: `All leads data removed (${stats.deletedClientsCount} leads cleared).`,
      stats,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to clear leads');
  }
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  try {
    const stats = await clearAllLeads(getTenantId(user));
    return NextResponse.json({
      success: true,
      message: `All leads data removed (${stats.deletedClientsCount} leads cleared).`,
      stats,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to clear leads');
  }
}
