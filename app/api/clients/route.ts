import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import User from '@/models/User';
import Activity from '@/models/Activity';
import { requireAuth } from '@/lib/apiMiddleware';
import { generateId } from '@/lib/utils';
import { ensureDefaultStatuses } from '@/lib/defaultStatuses';
import { seedSampleClientsIfEmpty } from '@/lib/serverSeed';
import { invalidateCache } from '@/lib/serverCache';
import { z } from 'zod';

const createClientSchema = z.object({
  name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  source: z.string().optional(),
  date: z.string().optional(),
  dates: z.array(z.string()).optional(),
  district: z.string().optional(),
  location: z.string().optional(),
  requirements: z.array(z.string()).optional(),
  packageDetails: z.string().optional(),
  noteContent: z.string().optional(),
  statusId: z.string().optional(),
  workPrice: z.union([z.number(), z.string().transform((v) => parseFloat(v) || 0)]).optional(),
  advancePaid: z.union([z.number(), z.string().transform((v) => parseFloat(v) || 0)]).optional(),
  paymentStatus: z
    .enum(['unpaid', 'advance-received', 'partially-paid', 'fully-paid'])
    .optional(),
  crew: z
    .array(
      z.object({
        userId: z.string().optional(),
        name: z.string(),
        role: z.string(),
        phone: z.string().optional(),
        assignedDate: z.string().optional(),
        notes: z.string().optional(),
        payout: z.number().optional(),
      })
    )
    .optional(),
});

export async function GET(request: NextRequest) {
  const { error } = await requireAuth(request);
  if (error) return error;
  try {
    await connectDB();
    await ensureDefaultStatuses();
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const statusId = searchParams.get('status') || '';
    const paymentStatus = searchParams.get('paymentStatus') || '';
    const district = searchParams.get('district') || '';
    const source = searchParams.get('source') || '';
    const sort = searchParams.get('sort') || 'newest';
    const archived = searchParams.get('archived') === 'true';

    const query: Record<string, unknown> = { isArchived: archived ? true : { $ne: true } };
    if (paymentStatus && paymentStatus !== 'all') {
      query.paymentStatus = paymentStatus;
    }
    if (district && district !== 'all') {
      query.district = district;
    }
    if (source && source !== 'all') {
      query.source = { $regex: source, $options: 'i' };
    }
    if (statusId && statusId !== 'all') {
      if (statusId.includes(',')) {
        const ids = statusId
          .split(',')
          .map((s) => s.trim())
          .filter((id) => mongoose.Types.ObjectId.isValid(id));
        if (ids.length > 0) query.status = { $in: ids };
      } else if (mongoose.Types.ObjectId.isValid(statusId)) {
        query.status = statusId;
      }
    }
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { phone: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
        { clientId: { $regex: escapedSearch, $options: 'i' } },
        { district: { $regex: escapedSearch, $options: 'i' } },
        { location: { $regex: escapedSearch, $options: 'i' } },
        { requirements: { $in: [new RegExp(escapedSearch, 'i')] } },
        { 'notes.content': { $regex: escapedSearch, $options: 'i' } },
      ];
    }

    const sortObj: Record<string, 1 | -1> =
      sort === 'oldest'
        ? { createdAt: 1 }
        : sort === 'updated'
        ? { updatedAt: -1 }
        : sort === 'alpha'
        ? { name: 1 }
        : { createdAt: -1 };

    const skip = (page - 1) * limit;
    const [clients, total] = await Promise.all([
      Client.find(query)
        .select('-notes')
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .populate('status', 'name color whatsappMessage')
        .populate('createdBy', 'name')
        .lean(),
      Client.countDocuments(query),
    ]);

    // Ensure every client has a valid status object (fall back to default if dangling reference)
    const sanitizedClients = clients.map((c) => {
      const statusObj =
        c.status && typeof c.status === 'object' && 'name' in c.status ? c.status : null;
      if (!statusObj) {
        return {
          ...c,
          status: {
            _id: 'default-new',
            name: 'New',
            color: '#6366f1',
            whatsappMessage: '',
          },
        };
      }
      return c;
    });

    return NextResponse.json({
      data: sanitizedClients,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      limit,
    });
  } catch (err: unknown) {
    console.error('Fetch clients error:', err);
    const message = err instanceof Error ? err.message : 'Failed to fetch clients';
    return NextResponse.json(
      { error: 'Failed to fetch clients', details: message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  try {
    await connectDB();
    const body = await request.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
    }
    const {
      name,
      phone,
      email,
      source: leadSource,
      date,
      dates,
      district,
      location,
      requirements,
      packageDetails,
      noteContent,
      statusId,
      workPrice,
      advancePaid,
      paymentStatus,
      crew,
    } = parsed.data;

    let statusDoc = null;
    if (statusId && mongoose.Types.ObjectId.isValid(statusId)) {
      statusDoc = await Status.findById(statusId);
    }
    if (!statusDoc) statusDoc = await Status.findOne({ name: 'New' });
    if (!statusDoc) statusDoc = await Status.findOne().sort({ order: 1 });
    if (!statusDoc) {
      // Auto-recover default statuses if none exist
      const seeded = await ensureDefaultStatuses();
      statusDoc = seeded.find((s) => s.name === 'New') || seeded[0];
    }
    if (!statusDoc) {
      return NextResponse.json(
        { error: 'No statuses found. Please visit /api/seed first.' },
        { status: 400 }
      );
    }

    const clientId = generateId('RC');
    const initialNotes = noteContent?.trim()
      ? [
          {
            content: noteContent.trim(),
            createdBy: user!.userId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]
      : [];

    const effectiveDates = Array.isArray(dates) && dates.length > 0
      ? dates
      : date?.trim()
      ? [date.trim()]
      : [];

    const client = await Client.create({
      clientId,
      name: name?.trim() || undefined,
      phone: phone?.trim() || undefined,
      email: email?.trim() || undefined,
      source: leadSource?.trim() || undefined,
      date: effectiveDates[0] || date?.trim() || undefined,
      dates: effectiveDates,
      district: district?.trim() || undefined,
      location: location?.trim() || undefined,
      requirements: Array.isArray(requirements) ? requirements : [],
      crew: Array.isArray(crew) ? crew : [],
      packageDetails: packageDetails?.trim() || undefined,
      workPrice: typeof workPrice === 'number' ? workPrice : 0,
      advancePaid: typeof advancePaid === 'number' ? advancePaid : 0,
      paymentStatus: paymentStatus || (advancePaid && advancePaid > 0 ? 'advance-received' : 'unpaid'),
      notes: initialNotes,
      status: statusDoc._id,
      statusHistory: [
        {
          status: statusDoc._id.toString(),
          statusName: statusDoc.name,
          changedBy: user!.userId,
          changedAt: new Date(),
        },
      ],
      createdBy: user!.userId,
    });

    await Activity.create({
      clientId: client._id,
      userId: user!.userId,
      action: 'client_created',
      description: `Client ${clientId} created`,
    });

    invalidateCache();

    const populated = await Client.findById(client._id)
      .populate('status', 'name color whatsappMessage')
      .populate('createdBy', 'name')
      .lean();
    return NextResponse.json({ data: populated }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to create client' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  try {
    await connectDB();
    const result = await Client.deleteMany({});
    await Activity.deleteMany({ clientId: { $exists: true } });
    invalidateCache();

    return NextResponse.json({
      message: `All leads successfully deleted (${result.deletedCount} removed)`,
      deletedCount: result.deletedCount,
    });
  } catch (err: unknown) {
    console.error('Delete all clients error:', err);
    return NextResponse.json({ error: 'Failed to delete leads' }, { status: 500 });
  }
}


