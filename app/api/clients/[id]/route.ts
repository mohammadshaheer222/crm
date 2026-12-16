import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import Activity from '@/models/Activity';
import { requireAuth } from '@/lib/apiMiddleware';
import { isValidObjectId, handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';
import { getSampleLeadById } from '@/lib/sampleLeads';
import { getTenantId } from '@/lib/tenant';
import { syncClientToGoogleCalendars } from '@/lib/googleCalendar';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  const { id } = await params;
  if (!isValidObjectId(id)) {
    if (id.startsWith('lead-')) {
      const demoClient = getSampleLeadById(id);
      return NextResponse.json({ data: demoClient });
    }
    return NextResponse.json({ error: 'Invalid client ID format' }, { status: 400 });
  }

  try {
    await connectDB();
    const client = await Client.findOne({ _id: id, tenantId })
      .populate('status', 'name color whatsappMessage')
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('notes.createdBy', 'name')
      .lean();

    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    return NextResponse.json({ data: client });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to fetch client');
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  const { id } = await params;
  if (!isValidObjectId(id)) {
    if (id.startsWith('lead-')) {
      try {
        await connectDB();
        const body = await request.json();
        const demoClient = getSampleLeadById(id);
        const { _id, ...restDemo } = demoClient;
        const newClient = await Client.create({
          ...restDemo,
          ...body,
          tenantId,
          createdBy: user?.userId,
        });
        return NextResponse.json({ data: newClient });
      } catch (err: unknown) {
        return handleApiError(err, 'Failed to update demo client');
      }
    }
    return NextResponse.json({ error: 'Invalid client ID format' }, { status: 400 });
  }

  try {
    await connectDB();
    const body = await request.json();
    const {
      name,
      phone,
      date,
      dates,
      eventPrograms,
      district,
      location,
      requirements,
      packageDetails,
      statusId,
      assignedTo,
      isArchived,
      workPrice,
      advancePaid,
      paymentStatus,
      deliverables,
      installments,
      crew,
      followUpDate,
      followUpTime,
      followUpReason,
      notepadContent,
      movedToSettled,
    } = body;

    const client = await Client.findOne({ _id: id, tenantId });
    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

    const previousEventPrograms = Array.isArray(client.eventPrograms)
      ? client.eventPrograms.map((ep) => ({
          date: ep.date,
          program: ep.program,
          googleEvents: Array.isArray(ep.googleEvents)
            ? ep.googleEvents.map((ge) => ({
                userId: ge.userId,
                eventId: ge.eventId,
                calendarId: ge.calendarId,
              }))
            : [],
        }))
      : [];

    if (name !== undefined) client.name = typeof name === 'string' ? name.trim() : name;
    if (phone !== undefined) client.phone = typeof phone === 'string' ? phone.trim() : phone;
    if (date !== undefined) client.date = date;
    if (dates !== undefined) client.dates = dates;
    if (eventPrograms !== undefined && Array.isArray(eventPrograms)) {
      const existingByDate = new Map(previousEventPrograms.map((ep) => [ep.date, ep]));
      const cleanedEventPrograms = eventPrograms
        .map((ep: { date?: string; program?: string }) => {
          const d = typeof ep?.date === 'string' ? ep.date.trim() : '';
          const existing = existingByDate.get(d);
          return {
            date: d,
            program: typeof ep?.program === 'string' ? ep.program.trim() : '',
            googleEvents: existing?.googleEvents || [],
          };
        })
        .filter((ep) => ep.date);
      client.eventPrograms = cleanedEventPrograms;
      client.dates = cleanedEventPrograms.map((ep) => ep.date);
      client.date = cleanedEventPrograms[0]?.date || '';
    } else if (date !== undefined && typeof date === 'string' && (!Array.isArray(client.eventPrograms) || client.eventPrograms.length === 0)) {
      const trimmedDate = date.trim();
      client.eventPrograms = trimmedDate ? [{ date: trimmedDate, program: '', googleEvents: [] }] : [];
    }
    if (district !== undefined) client.district = district;
    if (location !== undefined) client.location = location;
    if (requirements !== undefined) client.requirements = requirements;
    if (packageDetails !== undefined) client.packageDetails = packageDetails;
    if (assignedTo !== undefined) client.assignedTo = assignedTo;
    if (crew !== undefined) client.crew = crew;
    if (isArchived !== undefined) client.isArchived = isArchived;
    if (workPrice !== undefined) client.workPrice = Number(workPrice) || 0;
    if (advancePaid !== undefined) client.advancePaid = Number(advancePaid) || 0;
    if (paymentStatus !== undefined) client.paymentStatus = paymentStatus;
    if (deliverables !== undefined) client.deliverables = deliverables;
    if (followUpDate !== undefined) client.followUpDate = followUpDate;
    if (followUpTime !== undefined) client.followUpTime = followUpTime;
    if (followUpReason !== undefined) client.followUpReason = typeof followUpReason === 'string' ? followUpReason.trim() : followUpReason;
    if (notepadContent !== undefined) client.notepadContent = typeof notepadContent === 'string' ? notepadContent : '';
    if (movedToSettled !== undefined) client.movedToSettled = Boolean(movedToSettled);

    if (installments !== undefined) {
      client.installments = installments;
      const totalPaid = installments.reduce(
        (sum: number, inst: { status?: string; paidAmount?: number; amount?: number }) => {
          return (
            sum +
            (inst.status === 'paid'
              ? Number(inst.paidAmount) || Number(inst.amount) || 0
              : Number(inst.paidAmount) || 0)
          );
        },
        0
      );
      if (totalPaid > 0 && advancePaid === undefined) {
        client.advancePaid = totalPaid;
      }
      const price = client.workPrice || 0;
      if (price > 0 && totalPaid >= price) {
        client.paymentStatus = 'fully-paid';
      } else if (totalPaid > 0) {
        client.paymentStatus = 'partially-paid';
      }
    }

    if (statusId) {
      let newStatus = null;
      if (isValidObjectId(statusId)) {
        newStatus = await Status.findOne({ _id: statusId, tenantId });
      }
      if (!newStatus) {
        // Fallback: match by status name or alias (e.g., 'stat-open' -> 'Open')
        const rawStr = String(statusId).trim();
        const cleanName = rawStr.replace(/^stat-/, '').replace(/-/g, ' ');
        newStatus = await Status.findOne({
          tenantId,
          $or: [
            { name: { $regex: new RegExp(`^${rawStr}$`, 'i') } },
            { name: { $regex: new RegExp(`^${cleanName}$`, 'i') } },
          ],
        });
      }

      if (newStatus) {
        const currentStatusStr = client.status
          ? String(typeof client.status === 'object' && '_id' in client.status ? client.status._id : client.status)
          : '';

        if (newStatus._id.toString() !== currentStatusStr) {
          client.status = newStatus._id as mongoose.Types.ObjectId;
          if (!/\b(booked|confirmed|lost)\b/i.test(newStatus.name.trim())) {
            client.movedToSettled = false;
          }

          const safeUserId: mongoose.Types.ObjectId =
            user?.userId && isValidObjectId(user.userId)
              ? new mongoose.Types.ObjectId(user.userId)
              : client.createdBy
              ? (client.createdBy as mongoose.Types.ObjectId)
              : new mongoose.Types.ObjectId();

          if (!Array.isArray(client.statusHistory)) {
            client.statusHistory = [];
          }

          client.statusHistory.push({
            status: newStatus._id.toString(),
            statusName: newStatus.name,
            changedBy: safeUserId,
            changedAt: new Date(),
          });

          if (safeUserId) {
            try {
              await Activity.create({
                clientId: client._id,
                userId: safeUserId,
                tenantId,
                action: 'status_changed',
                description: `Status changed to "${newStatus.name}"`,
              });
            } catch (actErr) {
              console.warn('Failed to record status_changed activity:', actErr);
            }
          }
        }
      }
    }

    await client.save();

    // Real-time sync to connected Google Calendars whenever status/dates/details change
    const statusDoc = client.status
      ? await Status.findById(client.status).select('name').lean()
      : null;
    await syncClientToGoogleCalendars(client, statusDoc?.name || '', tenantId, {
      previousEventPrograms,
    }).catch((syncErr) => {
      console.warn('Google Calendar sync on update failed:', syncErr);
    });

    invalidateCache();
    const updated = await Client.findById(id)
      .populate('status', 'name color whatsappMessage')
      .populate('createdBy', 'name')
      .populate('assignedTo', 'name')
      .lean();

    return NextResponse.json({ data: updated });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update client');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  const { id } = await params;
  if (!isValidObjectId(id)) {
    if (id.startsWith('lead-')) {
      return NextResponse.json({ message: 'Demo client removed' });
    }
    return NextResponse.json({ error: 'Invalid client ID format' }, { status: 400 });
  }

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const permanent = searchParams.get('permanent') === 'true';

    // Security: Permanent deletion permanently deletes records and requires Admin privileges
    if (permanent) {
      if (user?.role !== 'admin') {
        return NextResponse.json(
          { error: 'Forbidden: Only administrators can permanently delete clients' },
          { status: 403 }
        );
      }

      const existingClient = await Client.findOne({ _id: id, tenantId });
      if (!existingClient) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

      await syncClientToGoogleCalendars(existingClient, '', tenantId, {
        forceRemove: true,
        skipSave: true,
      }).catch(() => {});

      const client = await Client.findOneAndDelete({ _id: id, tenantId }).select('_id name').lean();
      if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

      void Activity.create({
        clientId: client._id,
        userId: user!.userId,
        tenantId,
        action: 'client_deleted',
        description: `Client "${client.name || 'Client'}" permanently deleted`,
      }).catch(() => {});

      invalidateCache();

      return NextResponse.json({ message: 'Client permanently deleted successfully' });
    }

    // Soft-archive for standard staff and producers
    const client = await Client.findOneAndUpdate(
      { _id: id, tenantId },
      { isArchived: true },
      { new: true }
    );
    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

    await syncClientToGoogleCalendars(client, '', tenantId, { forceRemove: true }).catch(() => {});

    void Activity.create({
      clientId: client._id,
      userId: user!.userId,
      tenantId,
      action: 'client_archived',
      description: 'Client archived',
    }).catch(() => {});

    invalidateCache();

    return NextResponse.json({ message: 'Client archived successfully' });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to delete client');
  }
}
