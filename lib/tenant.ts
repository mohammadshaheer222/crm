import { TokenPayload } from './auth';

export function getTenantId(user: TokenPayload | null | undefined): string {
  if (!user) return '';
  return user.tenantId || user.userId;
}

export function resolveUserTenantId(user: {
  _id: { toString(): string };
  parentAdminId?: { toString(): string } | string | null;
}): string {
  if (user.parentAdminId) {
    return typeof user.parentAdminId === 'string'
      ? user.parentAdminId
      : user.parentAdminId.toString();
  }
  return user._id.toString();
}
