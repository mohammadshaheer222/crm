import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { signToken, verifyToken } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import { handleApiError } from '@/lib/apiError';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const superAdminCount = await User.countDocuments({ role: 'superadmin' });
    const token = request.cookies.get('admin-token')?.value;
    const verified = token ? await verifyToken(token) : null;
    const isAuthenticated = Boolean(verified && verified.role === 'superadmin');

    return NextResponse.json({
      needsSetup: superAdminCount === 0,
      authenticated: isAuthenticated,
      user: isAuthenticated
        ? {
            _id: verified!.userId,
            name: verified!.name,
            email: verified!.email,
            role: verified!.role,
          }
        : null,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to check admin auth status');
  }
}

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request, {
    windowMs: 10 * 60 * 1000,
    max: 10,
    message: 'Too many admin login attempts. Please wait 10 minutes before trying again.',
    keyPrefix: 'admin-login',
  });

  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    await connectDB();
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const { password } = parsed.data;

    const user = await User.findOne({ email, role: 'superadmin' });
    if (!user || !user.passwordHash || !(await user.comparePassword(password))) {
      return NextResponse.json(
        { error: 'Invalid Super Admin credentials' },
        { status: 401 }
      );
    }

    if (user.isActive === false) {
      return NextResponse.json(
        { error: 'Super Admin account is deactivated' },
        { status: 403 }
      );
    }

    const token = await signToken({
      userId: user._id.toString(),
      email: String(user.email),
      role: 'superadmin',
      name: String(user.name),
    });

    const response = NextResponse.json({
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    response.cookies.set('admin-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });

    return response;
  } catch (err: unknown) {
    return handleApiError(err, 'Admin login failed');
  }
}
