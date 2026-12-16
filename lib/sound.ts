'use client';

import { toast } from 'sonner';

export type SoundKind = 'booked' | 'lost' | 'followup' | 'move' | 'success';

export const CRM_NOTIFICATION_EVENT = 'crm:notification';
const SOUND_PREF_KEY = 'crm_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem(SOUND_PREF_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_PREF_KEY, String(enabled));
  } catch {
    // ignore
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const startTime = ctx.currentTime + startOffset;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/**
 * Plays a synthesized notification chime using the Web Audio API.
 */
export function playNotificationSound(kind: SoundKind = 'move'): void {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (kind === 'booked' || kind === 'success') {
      // Celebratory ascending major arpeggio (C5 - E5 - G5 - C6)
      playTone(ctx, 523.25, 0.0, 0.14, 0.12, 'triangle');
      playTone(ctx, 659.25, 0.09, 0.14, 0.12, 'triangle');
      playTone(ctx, 783.99, 0.18, 0.16, 0.13, 'triangle');
      playTone(ctx, 1046.5, 0.27, 0.28, 0.14, 'sine');
    } else if (kind === 'lost') {
      // Soft descending two-note tone (E4 -> C4)
      playTone(ctx, 329.63, 0.0, 0.14, 0.09, 'sine');
      playTone(ctx, 261.63, 0.11, 0.22, 0.09, 'sine');
    } else if (kind === 'followup') {
      // Crisp double alert chime (A5 -> C#6)
      playTone(ctx, 880, 0.0, 0.14, 0.11, 'sine');
      playTone(ctx, 1108.73, 0.13, 0.22, 0.12, 'sine');
    } else {
      // Soft stage-move chime (G5 -> B5)
      playTone(ctx, 783.99, 0.0, 0.09, 0.08, 'sine');
      playTone(ctx, 987.77, 0.07, 0.14, 0.09, 'sine');
    }
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

export function getStatusSoundKind(statusName?: string): SoundKind {
  const s = (statusName || '').trim().toLowerCase();
  if (/\b(booked|confirmed)\b/i.test(s)) return 'booked';
  if (/\blost\b/i.test(s)) return 'lost';
  return 'move';
}

export interface CrmNotificationPayload {
  id: string;
  title: string;
  description?: string;
  kind: SoundKind;
  createdAt: string;
}

/**
 * Triggers a sound, toast notification, and broadcasts to the Header notification bell.
 */
export function notifyStageChange(clientName: string | undefined, statusName: string): void {
  const label = clientName || 'Lead';
  const kind = getStatusSoundKind(statusName);

  playNotificationSound(kind);

  let title = `Moved "${label}" → ${statusName}`;
  let description: string | undefined;

  if (kind === 'booked') {
    title = `Booked! "${label}"`;
    description = `Moved to ${statusName}. Ready for event planning & crew assignment.`;
    toast.success(title, { description });
  } else if (kind === 'lost') {
    title = `Marked Lost: "${label}"`;
    description = `Lead moved to ${statusName}.`;
    toast(title, { description });
  } else {
    toast.success(title);
  }

  if (typeof window !== 'undefined') {
    const payload: CrmNotificationPayload = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      kind,
      createdAt: new Date().toISOString(),
    };
    window.dispatchEvent(new CustomEvent(CRM_NOTIFICATION_EVENT, { detail: payload }));
  }
}
