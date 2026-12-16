import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { requireAuth } from '@/lib/apiMiddleware';
import { evaluateSubscription } from '@/lib/subscription';
import { resolveUserTenantId } from '@/lib/tenant';
import { getCached, setCached } from '@/lib/serverCache';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  if (!user?.userId) {
    const response = NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    response.cookies.delete('auth-token');
    return response;
  }

  try {
    const cacheKey = `auth:me:${user.userId}`;
    const cachedUser = getCached<Record<string, unknown>>(cacheKey);
    if (cachedUser) {
      return NextResponse.json({ user: cachedUser }, { headers: { 'X-Cache': 'HIT' } });
    }

    if (mongoose.Types.ObjectId.isValid(user.userId)) {
      await connectDB();
      const dbUser = await User.findById(user.userId).select('-passwordHash -plainPassword').lean();
      if (dbUser) {
        if (dbUser.isActive === false) {
          const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
          response.cookies.delete('auth-token');
          return response;
        }

        let subEval = evaluateSubscription(dbUser);
        let effectiveSubscription = dbUser.subscription;
        if (subEval.isValid && dbUser.parentAdminId) {
          const parentAdmin = await User.findById(dbUser.parentAdminId)
            .select('subscription role')
            .lean();
          if (parentAdmin) {
            const parentEval = evaluateSubscription(parentAdmin);
            if (parentEval.isExpired) {
              subEval = parentEval;
            }
            if (parentAdmin.subscription) {
              effectiveSubscription = parentAdmin.subscription;
            }
          }
        }

        if (subEval.isExpired) {
          const response = NextResponse.json(
            {
              error: 'Your free subscription has expired. Please contact the administrator to renew.',
              code: 'SUBSCRIPTION_EXPIRED',
              expiresAt: subEval.expiresAt,
              studioName: dbUser.studioName || undefined,
              name: dbUser.name,
            },
            { status: 403 }
          );
          response.cookies.delete('auth-token');
          return response;
        }

        const userPayload = {
          ...dbUser,
          _id: dbUser._id.toString(),
          tenantId: resolveUserTenantId(dbUser),
          subscription: effectiveSubscription,
          allowedNavItems: Array.isArray(dbUser.allowedNavItems)
            ? dbUser.allowedNavItems.map(String)
            : [],
        };
        setCached(cacheKey, userPayload, 5000);
        return NextResponse.json({
          user: userPayload,
        });
      }
    }

    // Fall back to verified JWT payload if database user record was deleted or re-seeded
    return NextResponse.json({
      user: {
        _id: user.userId,
        name: user.name || 'Admin',
        email: user.email,
        role: user.role || 'admin',
        allowedNavItems: Array.isArray(user.allowedNavItems)
          ? user.allowedNavItems.map(String)
          : [],
      },
    });
  } catch (err: unknown) {
    console.error('API /api/auth/me error:', err);
    // If DB is temporarily unavailable or in error, maintain session from verified token
    if (user && user.userId && user.email) {
      return NextResponse.json({
        user: {
          _id: user.userId,
          name: user.name || 'Admin',
          email: user.email,
          role: user.role || 'admin',
          allowedNavItems: Array.isArray(user.allowedNavItems)
            ? user.allowedNavItems.map(String)
            : [],
        },
      });
    }

    const response = NextResponse.json({ error: 'Session invalid' }, { status: 401 });
    response.cookies.delete('auth-token');
    return response;
  }
}

