import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { requireSuperAdmin } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import {
  buildFreeTrialSubscription,
  buildSubscriptionFromExpiresAt,
  buildUnlimitedSubscription,
  DEFAULT_FREE_TRIAL_DAYS,
  evaluateSubscription,
} from '@/lib/subscription';
import { ensureDefaultStatuses } from '@/lib/defaultStatuses';
import { resolveUserTenantId } from '@/lib/tenant';
import { z } from 'zod';

const teamMemberInputSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(4),
  specialty: z.string().optional(),
  phone: z.string().optional(),
});

const createPhotographerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  password: z.string().min(4, 'Password must be at least 4 characters').max(128),
  role: z.enum(['admin', 'staff']).default('admin'),
  studioName: z.string().optional(),
  specialty: z.string().optional(),
  phone: z.string().optional(),
  city: z.string().optional(),
  avatarUrl: z.string().optional(),
  parentAdminId: z.string().optional().nullable(),
  plan: z.enum(['free_trial', 'pro', 'unlimited']).default('free_trial'),
  trialDays: z.number().min(1).max(3650).optional(),
  expiresAt: z.string().optional().nullable(),
  teamMembers: z.array(teamMemberInputSchema).optional(),
});

export async function GET(request: NextRequest) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const users = await User.find({ role: { $in: ['admin', 'staff'] } })
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const adminNameMap = new Map<string, { name: string; studioName?: string }>();
    for (const u of users) {
      if (u.role === 'admin') {
        adminNameMap.set(u._id.toString(), {
          name: u.name,
          studioName: u.studioName,
        });
      }
    }

    let totalCount = 0;
    let activeTrials = 0;
    let expiringSoon = 0;
    let expiredCount = 0;
    let unlimitedCount = 0;

    const enriched = users.map((u) => {
      totalCount++;
      const subEval = evaluateSubscription(u);

      if (subEval.isExpired) {
        expiredCount++;
      } else if (subEval.isUnlimited) {
        unlimitedCount++;
      } else {
        activeTrials++;
        if (subEval.daysRemaining !== null && subEval.daysRemaining <= 5) {
          expiringSoon++;
        }
      }

      const parentInfo = u.parentAdminId
        ? adminNameMap.get(u.parentAdminId.toString())
        : undefined;

      return {
        ...u,
        _id: u._id.toString(),
        parentAdminId: u.parentAdminId ? u.parentAdminId.toString() : undefined,
        parentStudioName: parentInfo?.studioName || parentInfo?.name || undefined,
        googleCalendarEnabled: u.googleCalendarEnabled !== false,
        subscriptionStatus: subEval,
      };
    });

    return NextResponse.json({
      data: enriched,
      summary: {
        totalCount,
        activeTrials,
        expiringSoon,
        expiredCount,
        unlimitedCount,
      },
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to load photographers');
  }
}

export async function POST(request: NextRequest) {
  const { error } = await requireSuperAdmin(request);
  if (error) return error;

  try {
    await connectDB();
    const body = await request.json();
    const parsed = createPhotographerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.toLowerCase().trim();

    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: 'A user with this email already exists' },
        { status: 409 }
      );
    }

    const trialDays = data.trialDays ?? DEFAULT_FREE_TRIAL_DAYS;
    const hasCustomDate = Boolean(data.expiresAt && !Number.isNaN(new Date(data.expiresAt).getTime()));
    const subscription =
      data.plan === 'unlimited'
        ? buildUnlimitedSubscription()
        : hasCustomDate
        ? buildSubscriptionFromExpiresAt(data.expiresAt!)
        : buildFreeTrialSubscription(trialDays);

    if (data.plan === 'pro') {
      subscription.plan = 'free_trial'; // Keep schema enum compatible or set pro
      (subscription as { plan: string }).plan = 'pro';
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const primaryUser = await User.create({
      name: data.name.trim(),
      email,
      passwordHash,
      plainPassword: data.password,
      avatarUrl: data.avatarUrl?.trim() || undefined,
      role: data.role,
      isActive: true,
      studioName: data.studioName?.trim() || undefined,
      specialty: data.specialty?.trim() || undefined,
      phone: data.phone?.trim() || undefined,
      city: data.city?.trim() || undefined,
      parentAdminId: data.parentAdminId || undefined,
      subscription,
    });

    // Seed the 10 default statuses for this photographer/studio tenant immediately
    await ensureDefaultStatuses(resolveUserTenantId(primaryUser));

    // If teamMembers were supplied along with a Studio Admin, create them too
    const createdTeam: Array<{ _id: string; name: string; email: string }> = [];
    if (data.teamMembers && data.teamMembers.length > 0) {
      for (const member of data.teamMembers) {
        const memberEmail = member.email.toLowerCase().trim();
        const dup = await User.findOne({ email: memberEmail });
        if (dup) continue;

        const memberHash = await bcrypt.hash(member.password, 12);
        const memberSub =
          data.plan === 'unlimited'
            ? buildUnlimitedSubscription()
            : hasCustomDate
            ? buildSubscriptionFromExpiresAt(data.expiresAt!)
            : buildFreeTrialSubscription(trialDays);

        const createdMember = await User.create({
          name: member.name.trim(),
          email: memberEmail,
          passwordHash: memberHash,
          plainPassword: member.password,
          role: 'staff',
          isActive: true,
          studioName: data.studioName?.trim() || undefined,
          specialty: member.specialty?.trim() || 'Photographer',
          phone: member.phone?.trim() || undefined,
          city: data.city?.trim() || undefined,
          parentAdminId: primaryUser._id,
          subscription: memberSub,
        });

        createdTeam.push({
          _id: createdMember._id.toString(),
          name: createdMember.name,
          email: createdMember.email,
        });
      }
    }

    return NextResponse.json(
      {
        data: {
          _id: primaryUser._id.toString(),
          name: primaryUser.name,
          email: primaryUser.email,
          role: primaryUser.role,
          studioName: primaryUser.studioName,
          subscription: primaryUser.subscription,
          createdTeam,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to create photographer account');
  }
}
