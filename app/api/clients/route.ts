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
import { getCached, setCached, invalidateCache } from '@/lib/serverCache';
import { getTenantId } from '@/lib/tenant';
import { isBookedStatusName, syncClientToGoogleCalendars } from '@/lib/googleCalendar';
import { z } from 'zod';

const createClientSchema = z.object({
  name: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  source: z.string().optional(),
  date: z.string().optional(),
  dates: z.array(z.string()).optional(),
  eventPrograms: z
    .array(
      z.object({
        date: z.string(),
        program: z.string().optional(),
      })
    )
    .optional(),
  district: z.string().optional(),
  location: z.string().optional(),
  requirements: z.array(z.string()).optional(),
  packageDetails: z.string().optional(),
  followUpDate: z.string().optional(),
  followUpTime: z.string().optional(),
  followUpReason: z.string().optional(),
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
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);
  try {
    const { searchParams } = new URL(request.url);
    const cacheKey = `clients:list:${tenantId}:${searchParams.toString()}`;
    const cached = getCached<Record<string, unknown>>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'Cache-Control': 'no-store',
          'X-Cache': 'HIT',
        },
      });
    }

    await connectDB();
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const statusId = searchParams.get('status') || '';
    const paymentStatus = searchParams.get('paymentStatus') || '';
    const district = searchParams.get('district') || '';
    const source = searchParams.get('source') || '';
    const sort = searchParams.get('sort') || 'newest';
    const archived = searchParams.get('archived') === 'true';
    const scope = searchParams.get('scope') || '';

    const query: Record<string, unknown> = { tenantId, isArchived: archived ? true : { $ne: true } };
    if (scope === 'followups') {
      query.followUpDate = { $exists: true, $nin: ['', null] };
    } else if (scope === 'pipeline' || scope === 'confirmed-lost') {
      const settledStatuses = await Status.find({
        tenantId,
        name: { $regex: /\b(booked|confirmed|lost)\b/i },
      })
        .select('_id')
        .lean();
      const settledIds = settledStatuses.map((s) => s._id);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      if (scope === 'confirmed-lost') {
        if (settledIds.length > 0) {
          query.status = { $in: settledIds };
        } else {
          query._id = { $in: [] };
        }
      } else if (scope === 'pipeline' && settledIds.length > 0) {
        query.$nor = [
          {
            status: { $in: settledIds },
            updatedAt: { $lt: sevenDaysAgo },
          },
          {
            status: { $in: settledIds },
            movedToSettled: true,
          },
        ];
      }
    }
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
        { 'eventPrograms.program': { $regex: escapedSearch, $options: 'i' } },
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
    const cachedStatuses = getCached<Array<{ _id: string; name: string; color?: string; whatsappMessage?: string }>>(
      `statuses:list:${tenantId}`
    );

    const [clients, total, fetchedStatuses] = await Promise.all([
      Client.find(query)
        .select('-notes')
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      Client.countDocuments(query),
      cachedStatuses
        ? Promise.resolve(cachedStatuses)
        : Status.find({ tenantId }).select('name color whatsappMessage').lean(),
    ]);

    const statusMap = new Map(
      fetchedStatuses.map((s) => [
        String(s._id),
        {
          _id: String(s._id),
          name: s.name,
          color: s.color || '#6366f1',
          whatsappMessage: s.whatsappMessage || '',
        },
      ])
    );

    // Ensure every client has a valid status object (fall back to default if dangling reference)
    const sanitizedClients = clients.map((c) => {
      const statusIdStr = c.status ? String(c.status) : '';
      const statusObj = statusMap.get(statusIdStr);
      return {
        ...c,
        status: statusObj || {
          _id: 'default-new',
          name: 'New',
          color: '#6366f1',
          whatsappMessage: '',
        },
      };
    });

    const responsePayload = {
      data: sanitizedClients,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      limit,
    };

    setCached(cacheKey, responsePayload, 10000);

    return NextResponse.json(responsePayload, {
      headers: {
        'Cache-Control': 'no-store',
        'X-Cache': 'MISS',
      },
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
  const tenantId = getTenantId(user);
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
      eventPrograms,
      district,
      location,
      requirements,
      packageDetails,
      followUpDate,
      followUpTime,
      followUpReason,
      noteContent,
      statusId,
      workPrice,
      advancePaid,
      paymentStatus,
      crew,
    } = parsed.data;

    // Resolve status from server cache first (0 DB round-trips) or single query
    let cachedStatuses = getCached<Array<{ _id: string; name: string; color?: string; whatsappMessage?: string }>>(
      `statuses:list:${tenantId}`
    );
    if (!cachedStatuses || cachedStatuses.length === 0) {
      const dbStatuses = await Status.find({ tenantId, isActive: { $ne: false } })
        .sort({ order: 1 })
        .select('name color whatsappMessage')
        .lean();
      if (dbStatuses.length > 0) {
        cachedStatuses = dbStatuses.map((s) => ({
          _id: String(s._id),
          name: s.name,
          color: s.color,
          whatsappMessage: s.whatsappMessage,
        }));
        setCached(`statuses:list:${tenantId}`, cachedStatuses, 15000);
      } else {
        const seeded = await ensureDefaultStatuses(tenantId);
        cachedStatuses = seeded.map((s) => ({
          _id: String(s._id),
          name: s.name,
          color: s.color,
          whatsappMessage: s.whatsappMessage,
        }));
      }
    }

    const statusDoc =
      (statusId && mongoose.Types.ObjectId.isValid(statusId)
        ? cachedStatuses.find((s) => String(s._id) === statusId)
        : undefined) ||
      cachedStatuses.find((s) => s.name === 'New') ||
      cachedStatuses[0];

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

    const cleanedEventPrograms = Array.isArray(eventPrograms)
      ? eventPrograms
          .map((ep) => ({
            date: (ep.date || '').trim(),
            program: (ep.program || '').trim(),
          }))
          .filter((ep) => ep.date)
      : [];

    const effectiveDates =
      cleanedEventPrograms.length > 0
        ? cleanedEventPrograms.map((ep) => ep.date)
        : Array.isArray(dates) && dates.length > 0
        ? dates
        : date?.trim()
        ? [date.trim()]
        : [];

    const finalEventPrograms =
      cleanedEventPrograms.length > 0
        ? cleanedEventPrograms
        : effectiveDates.map((d) => ({ date: d, program: '' }));

    const client = await Client.create({
      clientId,
      name: name?.trim() || undefined,
      phone: phone?.trim() || undefined,
      email: email?.trim() || undefined,
      source: leadSource?.trim() || undefined,
      date: effectiveDates[0] || date?.trim() || undefined,
      dates: effectiveDates,
      eventPrograms: finalEventPrograms,
      district: district?.trim() || undefined,
      location: location?.trim() || undefined,
      requirements: Array.isArray(requirements) ? requirements : [],
      crew: Array.isArray(crew) ? crew : [],
      packageDetails: packageDetails?.trim() || undefined,
      followUpDate: followUpDate?.trim() || undefined,
      followUpTime: followUpTime?.trim() || undefined,
      followUpReason: followUpReason?.trim() || undefined,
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
      tenantId,
    });

    // Non-blocking activity log so client creation responds immediately
    void Activity.create({
      clientId: client._id,
      userId: user!.userId,
      tenantId,
      action: 'client_created',
      description: `Client ${clientId} created`,
    }).catch(() => {});

    // Sync with Google Calendar in real time if created directly in Booked stage
    if (isBookedStatusName(statusDoc.name) && effectiveDates.length > 0) {
      await syncClientToGoogleCalendars(client, statusDoc.name, tenantId).catch((syncErr) => {
        console.warn('Google Calendar sync on create failed:', syncErr);
      });
    }

    invalidateCache();

    const responseClient = {
      ...client.toObject(),
      status: {
        _id: String(statusDoc._id),
        name: statusDoc.name,
        color: statusDoc.color || '#6366f1',
        whatsappMessage: statusDoc.whatsappMessage || '',
      },
      createdBy: {
        _id: user!.userId,
        name: user!.name,
      },
    };
    return NextResponse.json({ data: responseClient }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to create client' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  try {
    await connectDB();
    const result = await Client.deleteMany({ tenantId });
    await Activity.deleteMany({ tenantId, clientId: { $exists: true } });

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


