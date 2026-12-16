import { Client } from '@/types';

/**
 * Parse followUpDate (either "YYYY-MM-DDTHH:mm" from datetime-local or "YYYY-MM-DD")
 * and optional followUpTime (HH:mm) into epoch ms.
 */
export function getFollowUpTimestamp(date?: string, time?: string): number | null {
  if (!date || !date.trim()) return null;
  const trimmedDate = date.trim();
  if (trimmedDate.includes('T')) {
    const parsed = new Date(trimmedDate);
    return isNaN(parsed.getTime()) ? null : parsed.getTime();
  }
  const timePart = time && time.trim() ? time.trim() : '09:00';
  const parsed = new Date(`${trimmedDate}T${timePart}:00`);
  if (isNaN(parsed.getTime())) {
    const fallback = new Date(trimmedDate);
    return isNaN(fallback.getTime()) ? null : fallback.getTime();
  }
  return parsed.getTime();
}

export function isFollowUpDue(client: Pick<Client, 'followUpDate' | 'followUpTime'>): boolean {
  const ts = getFollowUpTimestamp(client.followUpDate, client.followUpTime);
  if (ts === null) return false;
  return ts <= Date.now();
}

export function formatFollowUpTime(time?: string): string {
  if (!time || !time.trim()) return '';
  const [hStr, mStr] = time.trim().split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr || '0', 10);
  if (isNaN(h) || isNaN(m)) return time;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatFollowUpDateTime(date?: string, time?: string): string {
  if (!date || !date.trim()) return '';
  const ts = getFollowUpTimestamp(date, time);
  if (ts === null) return date;
  const d = new Date(ts);
  const datePart = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
  if (date.includes('T') || (time && time.trim())) {
    const timePart = new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
    return `${datePart} • ${timePart}`;
  }
  return datePart;
}

/**
 * Compact follow-up string like "17 Dec, 11:00 am"
 */
export function formatFollowUpCompact(date?: string, time?: string): string {
  if (!date || !date.trim()) return '';
  const ts = getFollowUpTimestamp(date, time);
  if (ts === null) return date;
  const d = new Date(ts);
  const day = d.getDate();
  const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d);
  const hasTime = date.includes('T') || (time && time.trim());
  if (!hasTime) return `${day} ${month}`;
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(d)
    .toLowerCase();
  return `${day} ${month}, ${timePart}`;
}

export function isFollowUpToday(client: Pick<Client, 'followUpDate' | 'followUpTime'>): boolean {
  const ts = getFollowUpTimestamp(client.followUpDate, client.followUpTime);
  if (ts === null) return false;
  const d = new Date(ts);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

