import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Client from '@/models/Client';
import { requireAuth, requireAdmin } from '@/lib/apiMiddleware';

export async function GET(request: NextRequest) {
  const { error } = await requireAuth(request);
  if (error) return error;
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');

    const users = await User.find({ isActive: { $ne: false } })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    if (!date) {
      return NextResponse.json({ data: users });
    }

    // Check conflict commitments on this date across active clients
    const overlappingClients = await Client.find({
      isArchived: false,
      $or: [{ date }, { dates: date }],
    })
      .select('_id name location district date crew assignedTo')
      .lean();

    const dataWithAvailability = users.map((u) => {
      let isCommitted = false;
      let conflictDetails: {
        clientId: string;
        clientName: string;
        location: string;
        role: string;
        date: string;
      } | null = null;

      for (const client of overlappingClients) {
        const assignedCrew = (client.crew || []).find(
          (c: any) =>
            (c.userId && c.userId.toString() === u._id.toString()) ||
            c.name.trim().toLowerCase() === u.name.trim().toLowerCase()
        );

        if (assignedCrew) {
          isCommitted = true;
          conflictDetails = {
            clientId: client._id.toString(),
            clientName: client.name || 'Unnamed Client',
            location: client.district
              ? `${client.district}${client.location ? ` (${client.location})` : ''}`
              : client.location || 'Venue not specified',
            role: assignedCrew.role,
            date: assignedCrew.assignedDate || client.date || date,
          };
          break;
        }

        if (client.assignedTo && client.assignedTo.toString() === u._id.toString()) {
          isCommitted = true;
          conflictDetails = {
            clientId: client._id.toString(),
            clientName: client.name || 'Unnamed Client',
            location: client.district
              ? `${client.district}${client.location ? ` (${client.location})` : ''}`
              : client.location || 'Venue not specified',
            role: 'Assigned Lead',
            date: client.date || date,
          };
          break;
        }
      }

      return {
        ...u,
        isCommitted,
        conflictDetails,
      };
    });

    return NextResponse.json({ data: dataWithAvailability });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch team' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { error } = await requireAdmin(request);
  if (error) return error;
  try {
    await connectDB();
    const { name, email, password, role } = await request.json();
    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Name, email and password are required' }, { status: 400 });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, role: role || 'staff' });
    return NextResponse.json(
      { data: { _id: user._id, name: user.name, email: user.email, role: user.role } },
      { status: 201 }
    );
  } catch (err: unknown) {
    if ((err as { code?: number }).code === 11000) {
      return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

