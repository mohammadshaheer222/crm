import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Requirement from '@/models/Requirement';
import { requireAuth } from '@/lib/apiMiddleware';
import { getTenantId } from '@/lib/tenant';

const DEFAULT_REQUIREMENTS = [
  'Cinematic Wedding Film',
  'Candid Photography',
  'Traditional Photography',
  'Traditional Videography',
  'Pre-Wedding Shoot',
  'Drone Cinematography',
  'Wedding Teaser & Reels',
  'Premium Photo Album',
  'Live Streaming / LED Wall',
];

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth(req);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    await connectDB();
    let list = await Requirement.find({ tenantId }).sort({ order: 1, createdAt: 1 });

    if (list.length === 0) {
      const docs = DEFAULT_REQUIREMENTS.map((name, idx) => ({
        name,
        order: idx + 1,
        isDefault: true,
        tenantId,
      }));
      try {
        await Requirement.insertMany(docs);
      } catch (insertErr: unknown) {
        const code = (insertErr as { code?: number })?.code;
        if (code === 11000) {
          await Requirement.collection.dropIndex('name_1').catch(() => null);
          await Requirement.insertMany(docs);
        } else {
          throw insertErr;
        }
      }
      list = await Requirement.find({ tenantId }).sort({ order: 1, createdAt: 1 });
    }

    return NextResponse.json({ success: true, data: list });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch requirements';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth(req);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    await connectDB();
    const body = await req.json();
    const name = body.name?.trim();

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Requirement name is required' },
        { status: 400 }
      );
    }

    const existing = await Requirement.findOne({ tenantId, name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (existing) {
      return NextResponse.json({ success: true, data: existing });
    }

    const count = await Requirement.countDocuments({ tenantId });
    const newReq = await Requirement.create({
      name,
      order: count + 1,
      isDefault: false,
      tenantId,
    });

    return NextResponse.json({ success: true, data: newReq }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create requirement';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
