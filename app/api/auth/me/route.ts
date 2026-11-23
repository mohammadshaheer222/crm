import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { requireAuth } from '@/lib/apiMiddleware';

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  if (!user?.userId) {
    const response = NextResponse.json({ error: 'Invalid user session' }, { status: 401 });
    response.cookies.delete('auth-token');
    return response;
  }

  try {
    if (mongoose.Types.ObjectId.isValid(user.userId)) {
      await connectDB();
      const dbUser = await User.findById(user.userId).select('-passwordHash').lean();
      if (dbUser) {
        if (dbUser.isActive === false) {
          const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
          response.cookies.delete('auth-token');
          return response;
        }
        return NextResponse.json({
          user: {
            ...dbUser,
            _id: dbUser._id.toString(),
            allowedNavItems: Array.isArray(dbUser.allowedNavItems)
              ? dbUser.allowedNavItems.map(String)
              : [],
          },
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

