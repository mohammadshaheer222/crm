import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { signToken } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rateLimit';
import { handleApiError } from '@/lib/apiError';
import { evaluateSubscription } from '@/lib/subscription';
import { resolveUserTenantId } from '@/lib/tenant';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  // Rate limit: 8 login attempts per 10 minutes per IP to block brute-force
  const rateLimit = checkRateLimit(request, {
    windowMs: 10 * 60 * 1000,
    max: 8,
    message: 'Too many login attempts. Please wait 10 minutes before trying again.',
    keyPrefix: 'login',
  });

  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    await connectDB();
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const { password } = parsed.data;

    // Support all active accounts (matches true or missing isActive in legacy records)
    const user = await User.findOne({ email })
      .select('name email role passwordHash isActive parentAdminId studioName specialty subscription allowedNavItems')
      .lean();
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    if (user.isActive === false) {
      return NextResponse.json({ error: 'Account has been deactivated. Please contact your administrator.' }, { status: 403 });
    }

    if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    // Check photographer's subscription status
    let subEval = evaluateSubscription(user);
    if (subEval.isValid && user.parentAdminId) {
      const parentAdmin = await User.findById(user.parentAdminId).select('subscription role').lean();
      if (parentAdmin) {
        const parentEval = evaluateSubscription(parentAdmin);
        if (parentEval.isExpired) {
          subEval = parentEval;
        }
      }
    }

    if (subEval.isExpired) {
      return NextResponse.json(
        {
          error: subEval.isSuspended
            ? 'Your studio subscription has been suspended. Please contact the administrator.'
            : 'Your 30-day free subscription has expired. Please contact the administrator to renew.',
          code: 'SUBSCRIPTION_EXPIRED',
          expiresAt: subEval.expiresAt,
          studioName: user.studioName || undefined,
          name: user.name,
        },
        { status: 403 }
      );
    }

    const tenantId = resolveUserTenantId(user);
    const cleanNavItems = user.allowedNavItems ? Array.from(user.allowedNavItems).map(String) : [];
    const token = await signToken({
      userId: user._id.toString(),
      email: String(user.email),
      role: String(user.role),
      name: String(user.name),
      tenantId,
      allowedNavItems: cleanNavItems,
    });

    const response = NextResponse.json({
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId,
        studioName: user.studioName,
        specialty: user.specialty,
        subscription: user.subscription,
        allowedNavItems: cleanNavItems,
      },
    });

    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err: unknown) {
    return handleApiError(err, 'Login request could not be processed');
  }
}
