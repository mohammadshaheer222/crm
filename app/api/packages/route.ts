import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Package from '@/models/Package';
import { requireAuth } from '@/lib/apiMiddleware';
import { getTenantId } from '@/lib/tenant';
import { getCached, setCached, invalidateCache } from '@/lib/serverCache';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get('clientId');
    const cacheKey = `packages:list:${tenantId}:${clientId || 'all'}`;
    const cached = getCached<unknown[]>(cacheKey);
    if (cached) {
      return NextResponse.json({ data: cached }, { headers: { 'X-Cache': 'HIT' } });
    }

    await connectDB();
    const query = clientId ? { tenantId, clientId } : { tenantId };

    const packages = await Package.find(query).sort({ updatedAt: -1 }).lean();
    setCached(cacheKey, packages, 30000);
    return NextResponse.json({ data: packages }, { headers: { 'X-Cache': 'MISS' } });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch packages' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    await connectDB();
    const body = await request.json();
    delete body._id;
    delete body.__v;
    if (!body.title) {
      return NextResponse.json({ error: 'Package title is required' }, { status: 400 });
    }
    const pkg = await Package.create({
      ...body,
      tenantId,
      createdBy: user?.userId,
    });
    invalidateCache(`packages:list:${tenantId}`);
    return NextResponse.json({ data: pkg }, { status: 201 });
  } catch (err: unknown) {
    console.error('Failed to create package:', err);
    return NextResponse.json({ error: 'Failed to create package' }, { status: 500 });
  }
}
