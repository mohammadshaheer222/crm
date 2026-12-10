import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import User from '@/models/User';
import { requireAuth } from '@/lib/apiMiddleware';
import { getTenantId } from '@/lib/tenant';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  const tenantId = getTenantId(user);

  try {
    await connectDB();
    const { id } = await context.params;

    const client = await Client.findOne({ _id: id, tenantId }).lean();
    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const shootDate = client.date || (client.dates && client.dates[0]) || '';

    // Fetch all active team members belonging to this studio tenant
    const teamUsers = await User.find({
      isActive: true,
      role: { $ne: 'superadmin' },
      $or: [{ _id: tenantId }, { parentAdminId: tenantId }],
    })
      .select('_id name email role phone')
      .lean();

    // Check conflict commitments on shootDate
    const teamAvailability = [];

    if (shootDate) {
      // Find all OTHER clients in this tenant on the same date
      const overlappingClients = await Client.find({
        _id: { $ne: client._id },
        tenantId,
        isArchived: false,
        $or: [{ date: shootDate }, { dates: shootDate }],
      })
        .select('_id name location district date crew assignedTo')
        .lean();

      for (const tUser of teamUsers) {
        let isCommitted = false;
        let conflictDetails = null;

        for (const other of overlappingClients) {
          // Check if assigned in crew list
          const crewMatch = (other.crew || []).find(
            (c: any) =>
              (c.userId && c.userId.toString() === tUser._id.toString()) ||
              c.name.trim().toLowerCase() === tUser.name.trim().toLowerCase()
          );

          if (crewMatch) {
            isCommitted = true;
            conflictDetails = {
              clientId: other._id.toString(),
              clientName: other.name || 'Untitled Wedding',
              location: other.location || other.district || 'Venue TBD',
              role: crewMatch.role,
              date: shootDate,
            };
            break;
          }

          // Check if assignedTo
          if (other.assignedTo && other.assignedTo.toString() === tUser._id.toString()) {
            isCommitted = true;
            conflictDetails = {
              clientId: other._id.toString(),
              clientName: other.name || 'Untitled Wedding',
              location: other.location || other.district || 'Venue TBD',
              role: 'Lead Coordinator',
              date: shootDate,
            };
            break;
          }
        }

        teamAvailability.push({
          userId: tUser._id.toString(),
          name: tUser.name,
          email: tUser.email,
          role: tUser.role,
          isCommitted,
          conflictDetails,
        });
      }
    } else {
      for (const tUser of teamUsers) {
        teamAvailability.push({
          userId: tUser._id.toString(),
          name: tUser.name,
          email: tUser.email,
          role: tUser.role,
          isCommitted: false,
          conflictDetails: null,
        });
      }
    }

    return NextResponse.json({
      data: {
        crew: client.crew || [],
        shootDate,
        teamAvailability,
      },
    });
  } catch (error) {
    console.error('Error fetching client crew:', error);
    return NextResponse.json({ error: 'Failed to fetch crew data' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    await connectDB();
    const { id } = await context.params;
    const body = await request.json();
    const { userId, name, role, phone, assignedDate, notes, payout, forceAssign } = body;

    if (!name || !role) {
      return NextResponse.json(
        { error: 'Name and Role are required for crew assignment' },
        { status: 400 }
      );
    }

    const client = await Client.findById(id);
    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    const checkDate = assignedDate || client.date || (client.dates && client.dates[0]);

    // Check for conflict if not forced
    if (checkDate && !forceAssign) {
      const conflictClient = await Client.findOne({
        _id: { $ne: client._id },
        isArchived: false,
        $and: [
          { $or: [{ date: checkDate }, { dates: checkDate }] },
          {
            $or: [
              ...(userId ? [{ 'crew.userId': userId }] : []),
              { 'crew.name': { $regex: new RegExp(`^${name.trim()}$`, 'i') } },
              ...(userId ? [{ assignedTo: userId }] : []),
            ],
          },
        ],
      }).select('_id name location district date crew');

      if (conflictClient) {
        const matchedCrew = (conflictClient.crew || []).find(
          (c: any) =>
            (userId && c.userId && c.userId.toString() === userId.toString()) ||
            c.name.trim().toLowerCase() === name.trim().toLowerCase()
        );

        return NextResponse.json(
          {
            error: 'Crew member already committed to another shoot on this date',
            hasConflict: true,
            conflictDetails: {
              clientId: conflictClient._id,
              clientName: conflictClient.name || 'Wedding Shoot',
              location: conflictClient.location || conflictClient.district || 'Venue TBD',
              role: matchedCrew?.role || 'Photographer / Videographer',
              date: checkDate,
            },
          },
          { status: 409 }
        );
      }
    }

    // Add to crew array
    if (!client.crew) client.crew = [];

    const newCrewMember = {
      userId: userId || undefined,
      name: name.trim(),
      role: role.trim(),
      phone: phone?.trim() || undefined,
      assignedDate: checkDate || undefined,
      notes: notes?.trim() || undefined,
      payout: payout ? Number(payout) : undefined,
    };

    client.crew.push(newCrewMember as any);
    await client.save();

    return NextResponse.json(
      {
        message: 'Crew member assigned successfully',
        data: client.crew,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error assigning crew member:', error);
    return NextResponse.json({ error: 'Failed to assign crew member' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    await connectDB();
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const crewId = searchParams.get('crewId');

    if (!crewId) {
      return NextResponse.json({ error: 'crewId is required' }, { status: 400 });
    }

    const client = await Client.findById(id);
    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    client.crew = (client.crew || []).filter(
      (c: any) => c._id && c._id.toString() !== crewId
    ) as any;

    await client.save();

    return NextResponse.json({
      message: 'Crew assignment removed',
      data: client.crew,
    });
  } catch (error) {
    console.error('Error removing crew assignment:', error);
    return NextResponse.json({ error: 'Failed to remove crew assignment' }, { status: 500 });
  }
}
