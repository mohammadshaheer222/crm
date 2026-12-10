import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import { requireAuth } from '@/lib/apiMiddleware';
import { getCached, setCached } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  const CACHE_KEY = `dashboard:stats:${tenantId}`;

  try {
    // 1. Instant response from in-memory cache if available (sub-millisecond)
    const cached = getCached<Record<string, unknown>>(CACHE_KEY);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'Cache-Control': 'private, s-maxage=5, stale-while-revalidate=15',
          'X-Cache': 'HIT',
        },
      });
    }

    await connectDB();

    const [statuses, totalClients, archivedClients, revenueAgg, statusCountsAgg] =
      await Promise.all([
        Status.find({ tenantId, isActive: { $ne: false } })
          .sort({ order: 1 })
          .lean(),
        Client.countDocuments({ tenantId, isArchived: false }),
        Client.countDocuments({ tenantId, isArchived: true }),
        Client.aggregate([
          { $match: { tenantId, isArchived: false } },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: { $ifNull: ['$workPrice', 0] } },
              totalAdvance: { $sum: { $ifNull: ['$advancePaid', 0] } },
            },
          },
        ]),
        Client.aggregate([
          { $match: { tenantId, isArchived: false } },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
              totalValue: { $sum: { $ifNull: ['$workPrice', 0] } },
            },
          },
        ]),
      ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const totalAdvance = revenueAgg[0]?.totalAdvance || 0;
    const pendingPayments = Math.max(0, totalRevenue - totalAdvance);

    const averageDealValue = totalClients > 0 ? Math.round(totalRevenue / totalClients) : 0;
    const averageAdvance = totalClients > 0 ? Math.round(totalAdvance / totalClients) : 0;

    // Map aggregated status counts
    const aggMap = new Map<string, { count: number; totalValue: number }>();
    statusCountsAgg.forEach((item) => {
      if (item._id) {
        aggMap.set(item._id.toString(), {
          count: item.count,
          totalValue: item.totalValue,
        });
      }
    });

    const statusBreakdown = statuses.map((s, idx) => {
      const data = aggMap.get(s._id.toString()) || { count: 0, totalValue: 0 };
      const count = data.count;
      const totalVal = data.totalValue;
      const percentage = totalClients > 0 ? Math.round((count / totalClients) * 100) : 0;
      const averageValue = count > 0 ? Math.round(totalVal / count) : 0;

      return {
        _id: s._id.toString(),
        name: s.name,
        color: s.color || '#111827',
        order: s.order ?? idx,
        count,
        percentage,
        totalValue: totalVal,
        averageValue,
      };
    });

    // Count specific active and new clients for backwards compatibility
    const activeStat = statusBreakdown.find((s) => s.name.toLowerCase().includes('active'));
    const pendingStat = statusBreakdown.find((s) => s.name.toLowerCase().includes('pending'));
    const newStat = statusBreakdown.find((s) => s.name.toLowerCase().includes('new'));

    // Conversion rate: clients that are not "Lost" or "Cancelled"
    const nonLostClients = statusBreakdown
      .filter((s) => !s.name.toLowerCase().includes('lost') && !s.name.toLowerCase().includes('cancel'))
      .reduce((acc, curr) => acc + curr.count, 0);
    const conversionRate = totalClients > 0 ? Math.round((nonLostClients / totalClients) * 100) : 0;

    const result = {
      totalClients,
      activeClients: activeStat?.count || 0,
      pendingClients: pendingStat?.count || 0,
      newClients: newStat?.count || 0,
      archivedClients,
      completedProjects: 0,
      cancelledProjects: 0,
      upcomingEvents: 0,
      totalRevenue,
      totalAdvance,
      pendingPayments,
      averageDealValue,
      averageAdvance,
      conversionRate,
      statusBreakdown,
    };

    // Cache on server for 10 seconds (invalidated immediately upon any client mutation)
    setCached(CACHE_KEY, result, 10000);

    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'private, s-maxage=5, stale-while-revalidate=15',
        'X-Cache': 'MISS',
      },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
