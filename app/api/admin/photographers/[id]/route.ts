import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { requireSuperAdmin } from '@/lib/apiMiddleware';
import { isValidObjectId, handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';
import {
  buildFreeTrialSubscription,
  buildSubscriptionFromExpiresAt,
  buildUnlimitedSubscription,
  evaluateSubscription,
} from '@/lib/subscription';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid photographer ID' }, { status: 400 });
  }

  try {
    await connectDB();
    const user = await User.findById(id);
    if (!user || user.role === 'superadmin') {
      return NextResponse.json({ error: 'Photographer not found' }, { status: 404 });
    }

    const body = await request.json();

    // Update profile fields
    if (typeof body.name === 'string' && body.name.trim()) {
      user.name = body.name.trim();
    }
    if (typeof body.studioName === 'string') {
      user.studioName = body.studioName.trim() || undefined;
    }
    if (typeof body.specialty === 'string') {
      user.specialty = body.specialty.trim() || undefined;
    }
    if (typeof body.phone === 'string') {
      user.phone = body.phone.trim() || undefined;
    }
    if (typeof body.city === 'string') {
      user.city = body.city.trim() || undefined;
    }
    if (typeof body.avatarUrl === 'string') {
      user.avatarUrl = body.avatarUrl.trim() || undefined;
    }
    if (body.role === 'admin' || body.role === 'staff') {
      user.role = body.role;
    }
    if (typeof body.isActive === 'boolean') {
      user.isActive = body.isActive;
    }
    if (body.parentAdminId !== undefined) {
      user.parentAdminId = body.parentAdminId || null;
    }
    if (typeof body.password === 'string' && body.password.trim().length >= 4) {
      const trimmedPw = body.password.trim();
      user.passwordHash = await bcrypt.hash(trimmedPw, 12);
      user.plainPassword = trimmedPw;
    }
    if (Array.isArray(body.allowedNavItems)) {
      user.allowedNavItems = body.allowedNavItems.map(String);
    }
    if (typeof body.googleCalendarEnabled === 'boolean') {
      user.googleCalendarEnabled = body.googleCalendarEnabled;
      user.markModified('googleCalendarEnabled');
    }

    // Subscription actions
    if (body.subscriptionAction) {
      const action = body.subscriptionAction;
      if (action === 'extend_days') {
        const days = Math.max(1, Number(body.days) || 30);
        const currentExpires = user.subscription?.expiresAt
          ? new Date(user.subscription.expiresAt).getTime()
          : 0;
        const baseTime = Math.max(Date.now(), currentExpires);
        const newExpiresAt = new Date(baseTime + days * 24 * 60 * 60 * 1000);
        const startDate = user.subscription?.startDate || new Date();
        const totalDays = Math.ceil(
          (newExpiresAt.getTime() - new Date(startDate).getTime()) / (24 * 60 * 60 * 1000)
        );
        user.subscription = {
          plan: user.subscription?.plan === 'pro' ? 'pro' : 'free_trial',
          status: 'active',
          startDate,
          expiresAt: newExpiresAt,
          trialDays: totalDays,
        };
      } else if (action === 'set_days') {
        const days = Math.max(1, Number(body.days) || 30);
        user.subscription = buildFreeTrialSubscription(days);
      } else if (action === 'set_datetime' && body.expiresAt) {
        const parsedDate = new Date(body.expiresAt);
        if (Number.isNaN(parsedDate.getTime())) {
          return NextResponse.json({ error: 'Invalid expiration date & time' }, { status: 400 });
        }
        user.subscription = buildSubscriptionFromExpiresAt(parsedDate);
      } else if (action === 'set_unlimited') {
        user.subscription = buildUnlimitedSubscription();
      } else if (action === 'expire_now') {
        user.subscription = {
          plan: 'expired',
          status: 'expired',
          startDate: user.subscription?.startDate || new Date(),
          expiresAt: new Date(Date.now() - 1000),
          trialDays: user.subscription?.trialDays || 30,
        };
      } else if (action === 'suspend') {
        user.subscription = {
          plan: user.subscription?.plan || 'free_trial',
          status: 'suspended',
          startDate: user.subscription?.startDate || new Date(),
          expiresAt: user.subscription?.expiresAt || null,
          trialDays: user.subscription?.trialDays || 30,
        };
      } else if (action === 'activate') {
        if (
          !user.subscription?.expiresAt ||
          new Date(user.subscription.expiresAt).getTime() <= Date.now()
        ) {
          user.subscription = buildFreeTrialSubscription(Number(body.days) || 30);
        } else {
          user.subscription.status = 'active';
          if (user.subscription.plan === 'expired') {
            user.subscription.plan = 'free_trial';
          }
        }
      }
    }

    await user.save();
    if (typeof body.googleCalendarEnabled === 'boolean') {
      await User.updateOne(
        { _id: id },
        { $set: { googleCalendarEnabled: body.googleCalendarEnabled } }
      );
    }
    invalidateCache('auth:me:');

    const plain = user.toObject();
    const { passwordHash: _removed, ...safeUser } = plain;
    return NextResponse.json({
      data: {
        ...safeUser,
        _id: user._id.toString(),
        googleCalendarEnabled:
          typeof body.googleCalendarEnabled === 'boolean'
            ? body.googleCalendarEnabled
            : user.googleCalendarEnabled !== false,
        subscriptionStatus: evaluateSubscription(user),
      },
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update photographer');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid photographer ID' }, { status: 400 });
  }

  try {
    await connectDB();
    const target = await User.findById(id);
    if (!target || target.role === 'superadmin') {
      return NextResponse.json({ error: 'Photographer not found' }, { status: 404 });
    }

    await User.findByIdAndDelete(id);
    return NextResponse.json({ message: 'Photographer account deleted' });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to delete photographer');
  }
}
