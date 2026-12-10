export const DEFAULT_FREE_TRIAL_DAYS = 30;

export interface SubscriptionInput {
  plan?: 'free_trial' | 'pro' | 'unlimited' | 'expired';
  status?: 'active' | 'expired' | 'suspended';
  startDate?: Date | string | null;
  expiresAt?: Date | string | null;
  trialDays?: number;
}

export interface EvaluatedSubscription {
  isValid: boolean;
  isExpired: boolean;
  isSuspended: boolean;
  isUnlimited: boolean;
  isLegacy?: boolean;
  daysRemaining: number | null;
  timeRemainingLabel?: string | null;
  status: 'active' | 'expired' | 'suspended';
  plan: string;
  expiresAt: string | null;
}

export function buildFreeTrialSubscription(days = DEFAULT_FREE_TRIAL_DAYS) {
  const safeDays = Math.max(1, Math.round(Number(days) || DEFAULT_FREE_TRIAL_DAYS));
  const startDate = new Date();
  const expiresAt = new Date(startDate.getTime() + safeDays * 24 * 60 * 60 * 1000);
  return {
    plan: 'free_trial' as const,
    status: 'active' as const,
    startDate,
    expiresAt,
    trialDays: safeDays,
  };
}

export function buildSubscriptionFromExpiresAt(expiresAtInput: Date | string) {
  const startDate = new Date();
  const expiresAt = new Date(expiresAtInput);
  const diffMs = expiresAt.getTime() - startDate.getTime();
  const trialDays = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  return {
    plan: 'free_trial' as const,
    status: diffMs > 0 ? ('active' as const) : ('expired' as const),
    startDate,
    expiresAt,
    trialDays,
  };
}

export function buildUnlimitedSubscription() {
  return {
    plan: 'unlimited' as const,
    status: 'active' as const,
    startDate: new Date(),
    expiresAt: null,
    trialDays: 0,
  };
}

export function evaluateSubscription(user: {
  role?: string;
  subscription?: SubscriptionInput | null;
}): EvaluatedSubscription {
  if (user.role === 'superadmin') {
    return {
      isValid: true,
      isExpired: false,
      isSuspended: false,
      isUnlimited: true,
      daysRemaining: null,
      status: 'active',
      plan: 'unlimited',
      expiresAt: null,
    };
  }

  const sub = user.subscription;
  if (!sub) {
    return {
      isValid: true,
      isExpired: false,
      isSuspended: false,
      isUnlimited: true,
      isLegacy: true,
      daysRemaining: null,
      status: 'active',
      plan: 'unlimited',
      expiresAt: null,
    };
  }

  const expiresAtIso = sub.expiresAt ? new Date(sub.expiresAt).toISOString() : null;

  if (sub.status === 'suspended') {
    return {
      isValid: false,
      isExpired: true,
      isSuspended: true,
      isUnlimited: false,
      daysRemaining: 0,
      status: 'suspended',
      plan: sub.plan || 'expired',
      expiresAt: expiresAtIso,
    };
  }

  if (sub.plan === 'unlimited' && sub.status === 'active') {
    return {
      isValid: true,
      isExpired: false,
      isSuspended: false,
      isUnlimited: true,
      daysRemaining: null,
      status: 'active',
      plan: 'unlimited',
      expiresAt: null,
    };
  }

  if (sub.status === 'expired' || sub.plan === 'expired') {
    return {
      isValid: false,
      isExpired: true,
      isSuspended: false,
      isUnlimited: false,
      daysRemaining: 0,
      status: 'expired',
      plan: 'expired',
      expiresAt: expiresAtIso,
    };
  }

  if (sub.expiresAt) {
    const diffMs = new Date(sub.expiresAt).getTime() - Date.now();
    if (diffMs <= 0) {
      return {
        isValid: false,
        isExpired: true,
        isSuspended: false,
        isUnlimited: false,
        daysRemaining: 0,
        status: 'expired',
        plan: sub.plan || 'free_trial',
        expiresAt: expiresAtIso,
      };
    }

    const daysRemaining = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    const totalMinutes = Math.floor(diffMs / 60000);
    const d = Math.floor(totalMinutes / (60 * 24));
    const h = Math.floor((totalMinutes % (60 * 24)) / 60);
    const m = totalMinutes % 60;
    const timeRemainingLabel =
      d >= 1 ? `${d}d ${h}h left` : h >= 1 ? `${h}h ${m}m left` : `${Math.max(1, m)}m left`;

    return {
      isValid: true,
      isExpired: false,
      isSuspended: false,
      isUnlimited: false,
      daysRemaining,
      timeRemainingLabel,
      status: 'active',
      plan: sub.plan || 'free_trial',
      expiresAt: expiresAtIso,
    };
  }

  return {
    isValid: true,
    isExpired: false,
    isSuspended: false,
    isUnlimited: true,
    daysRemaining: null,
    status: 'active',
    plan: sub.plan || 'unlimited',
    expiresAt: null,
  };
}
