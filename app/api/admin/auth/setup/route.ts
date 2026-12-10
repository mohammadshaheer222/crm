import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { signToken } from '@/lib/auth';
import { handleApiError } from '@/lib/apiError';
import { buildUnlimitedSubscription } from '@/lib/subscription';
import { z } from 'zod';

const setupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const existingSuperAdmin = await User.countDocuments({ role: 'superadmin' });
    if (existingSuperAdmin > 0) {
      return NextResponse.json(
        { error: 'Super Admin is already configured. Please sign in.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const name = parsed.data.name.trim();
    const email = parsed.data.email.toLowerCase().trim();
    const { password } = parsed.data;

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return NextResponse.json(
        { error: 'This email is already registered as a studio user. Use a dedicated Super Admin email.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'superadmin',
      isActive: true,
      subscription: buildUnlimitedSubscription(),
    });

    const token = await signToken({
      userId: user._id.toString(),
      email: user.email,
      role: 'superadmin',
      name: user.name,
    });

    const response = NextResponse.json(
      {
        user: {
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      { status: 201 }
    );

    response.cookies.set('admin-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    return response;
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to initialize Super Admin');
  }
}
