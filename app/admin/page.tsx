'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Camera,
  Users,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  LogOut,
  Trash2,
  Edit3,
  CalendarClock,
  Infinity as InfinityIcon,
  MapPin,
  Phone,
  Building2,
  Loader2,
  ExternalLink,
  Ban,
  Sparkles,
  UserPlus,
  SlidersHorizontal,
  Download,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Wand2,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { navItems } from '@/components/layout/Sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getInitials, formatDate, cn } from '@/lib/utils';
import { toast } from 'sonner';

interface SubscriptionStatus {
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

function toDateTimeLocalValue(input: Date | string): string {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

interface PhotographerRecord {
  _id: string;
  name: string;
  email: string;
  plainPassword?: string;
  avatarUrl?: string;
  role: 'admin' | 'staff';
  isActive: boolean;
  studioName?: string;
  specialty?: string;
  phone?: string;
  city?: string;
  parentAdminId?: string;
  parentStudioName?: string;
  allowedNavItems?: string[];
  googleCalendarEnabled?: boolean;
  subscriptionStatus: SubscriptionStatus;
  createdAt: string;
}

interface SummaryKPIs {
  totalCount: number;
  activeTrials: number;
  expiringSoon: number;
  expiredCount: number;
  unlimitedCount: number;
}

interface TeamMemberDraft {
  name: string;
  email: string;
  password: string;
  specialty: string;
  phone: string;
}

const SPECIALTIES = [
  'Studio Owner',
  'Lead Photographer',
  'Candid Photographer',
  'Cinematographer',
  'Traditional Videographer',
  'Drone Pilot',
  'Colorist / Editor',
  'Assistant',
];

const TRIAL_PRESETS = [
  { label: '7 Days', value: 7 },
  { label: '14 Days', value: 14 },
  { label: '30 Days', value: 30 },
  { label: '60 Days', value: 60 },
  { label: '90 Days', value: 90 },
];

function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$!';
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
  const pool = upper + lower + digits;
  let pw = pick(upper) + pick(lower) + pick(digits) + pick(symbols);
  for (let i = 0; i < 6; i++) {
    pw += pick(pool);
  }
  return pw
    .split('')
    .sort(() => Math.random() - 0.5)
    .join('');
}

async function readImageFileAsDataUrl(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be under 5MB');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const maxSize = 512;
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          } else {
            w = Math.round((w * maxSize) / h);
            h = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.9));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.readAsDataURL(file);
  });
}

export default function SuperAdminDashboardPage() {
  const [photographers, setPhotographers] = useState<PhotographerRecord[]>([]);
  const [summary, setSummary] = useState<SummaryKPIs>({
    totalCount: 0,
    activeTrials: 0,
    expiringSoon: 0,
    expiredCount: 0,
    unlimitedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'active' | 'expiring' | 'expired' | 'unlimited'>('all');

  // Add Photographer / Studio Modal
  const [addOpen, setAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formRole, setFormRole] = useState<'admin' | 'staff'>('admin');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [formAvatarUrl, setFormAvatarUrl] = useState('');
  const [formStudioName, setFormStudioName] = useState('');
  const [formSpecialty, setFormSpecialty] = useState('Studio Owner');
  const [formPhone, setFormPhone] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formParentAdminId, setFormParentAdminId] = useState<string>('none');
  const [formPlan, setFormPlan] = useState<'free_trial' | 'unlimited'>('free_trial');
  const [formTrialDays, setFormTrialDays] = useState<number>(30);
  const [formExpiresAt, setFormExpiresAt] = useState<string>(() =>
    toDateTimeLocalValue(new Date(Date.now() + 30 * 86400000))
  );
  const [teamDrafts, setTeamDrafts] = useState<TeamMemberDraft[]>([]);

  // Manage Subscription Modal
  const [subUser, setSubUser] = useState<PhotographerRecord | null>(null);
  const [customDays, setCustomDays] = useState<number>(30);
  const [customDateTime, setCustomDateTime] = useState<string>('');
  const [savingSub, setSavingSub] = useState(false);

  // Edit Photographer Modal
  const [editUser, setEditUser] = useState<PhotographerRecord | null>(null);

  // Section Access Modal (Show/Hide Sidebar Sections per Photographer)
  const [accessUser, setAccessUser] = useState<PhotographerRecord | null>(null);
  const [selectedNavItems, setSelectedNavItems] = useState<string[]>([]);
  const [savingAccess, setSavingAccess] = useState(false);

  // Download Data Export state
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [editName, setEditName] = useState('');
  const [editStudioName, setEditStudioName] = useState('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Super Admin Profile & SEO Image
  const [adminProfile, setAdminProfile] = useState<{ name: string; email: string; avatarUrl: string }>({
    name: 'Super Admin',
    email: '',
    avatarUrl: '',
  });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileNameDraft, setProfileNameDraft] = useState('');
  const [profileAvatarDraft, setProfileAvatarDraft] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Google Calendar Platform OAuth Config
  const [gcalModalOpen, setGcalModalOpen] = useState(false);
  const [gcalConfigured, setGcalConfigured] = useState(false);
  const [gcalEnabled, setGcalEnabled] = useState(true);
  const [togglingGcal, setTogglingGcal] = useState(false);
  const [gcalSource, setGcalSource] = useState<'env' | 'db' | 'none'>('none');
  const [gcalClientId, setGcalClientId] = useState('');
  const [gcalClientSecret, setGcalClientSecret] = useState('');
  const [gcalRedirectUri, setGcalRedirectUri] = useState('');
  const [savingGcal, setSavingGcal] = useState(false);

  // Delete Confirm
  const [deletingUser, setDeletingUser] = useState<PhotographerRecord | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const fetchPhotographers = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/photographers');
      if (res.status === 401 || res.status === 403) {
        window.location.href = '/portal-admin-access';
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setPhotographers(data.data || []);
      if (data.summary) setSummary(data.summary);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load photographers');
    } finally {
      setLoading(false);
    }
  };

  const fetchAdminProfile = async () => {
    try {
      const res = await fetch('/api/admin/profile');
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setAdminProfile({
            name: json.data.name || 'Super Admin',
            email: json.data.email || '',
            avatarUrl: json.data.avatarUrl || '',
          });
        }
      }
    } catch {
      // ignore
    }
  };

  const fetchGoogleConfig = async () => {
    try {
      const res = await fetch('/api/admin/google-config');
      if (res.ok) {
        const data = await res.json();
        setGcalConfigured(Boolean(data.configured));
        setGcalEnabled(data.enabled !== false);
        setGcalSource(data.source || 'none');
        if (data.source === 'db') setGcalClientId(data.clientId || '');
        setGcalRedirectUri(data.redirectUri || '');
      }
    } catch {
      // ignore
    }
  };

  const handleSaveGoogleConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGcal(true);
    try {
      const res = await fetch('/api/admin/google-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: gcalClientId,
          clientSecret: gcalClientSecret,
          redirectUri: gcalRedirectUri,
          enabled: gcalEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save Google OAuth config');
      toast.success(data.message || 'Google Calendar OAuth configured');
      setGcalClientSecret('');
      setGcalModalOpen(false);
      fetchGoogleConfig();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save Google OAuth config');
    } finally {
      setSavingGcal(false);
    }
  };

  const handleToggleGoogleEnabled = async (nextEnabled: boolean) => {
    setTogglingGcal(true);
    const prev = gcalEnabled;
    setGcalEnabled(nextEnabled);
    try {
      const res = await fetch('/api/admin/google-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');
      toast.success(
        nextEnabled
          ? 'Google Calendar button enabled for studios'
          : 'Google Calendar button disabled across CRM'
      );
    } catch (err: unknown) {
      setGcalEnabled(prev);
      toast.error(err instanceof Error ? err.message : 'Failed to toggle Google Calendar');
    } finally {
      setTogglingGcal(false);
    }
  };

  useEffect(() => {
    fetchPhotographers();
    fetchAdminProfile();
    fetchGoogleConfig();
  }, []);

  const studioAdmins = useMemo(
    () => photographers.filter((p) => p.role === 'admin'),
    [photographers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return photographers.filter((p) => {
      const sub = p.subscriptionStatus;
      if (filterTab === 'active' && (sub.isExpired || sub.isUnlimited)) return false;
      if (
        filterTab === 'expiring' &&
        (sub.isExpired || sub.isUnlimited || sub.daysRemaining === null || sub.daysRemaining > 5)
      ) {
        return false;
      }
      if (filterTab === 'expired' && !sub.isExpired) return false;
      if (filterTab === 'unlimited' && !sub.isUnlimited) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.studioName || '').toLowerCase().includes(q) ||
        (p.specialty || '').toLowerCase().includes(q) ||
        (p.city || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q)
      );
    });
  }, [photographers, search, filterTab]);

  const resetAddForm = () => {
    setFormRole('admin');
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setShowAddPassword(false);
    setFormAvatarUrl('');
    setFormStudioName('');
    setFormSpecialty('Studio Owner');
    setFormPhone('');
    setFormCity('');
    setFormParentAdminId('none');
    setFormPlan('free_trial');
    setFormTrialDays(30);
    setFormExpiresAt(toDateTimeLocalValue(new Date(Date.now() + 30 * 86400000)));
    setTeamDrafts([]);
  };

  const handleAddTeamDraft = () => {
    setTeamDrafts((prev) => [
      ...prev,
      { name: '', email: '', password: '', specialty: 'Candid Photographer', phone: '' },
    ]);
  };

  const handleUpdateTeamDraft = (idx: number, field: keyof TeamMemberDraft, value: string) => {
    setTeamDrafts((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveTeamDraft = (idx: number) => {
    setTeamDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreatePhotographer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const validTeamDrafts =
        formRole === 'admin'
          ? teamDrafts.filter((m) => m.name.trim() && m.email.trim() && m.password.trim())
          : [];

      const res = await fetch('/api/admin/photographers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          password: formPassword,
          role: formRole,
          studioName: formStudioName,
          specialty: formSpecialty,
          phone: formPhone,
          city: formCity,
          avatarUrl: formAvatarUrl || undefined,
          parentAdminId:
            formRole === 'staff' && formParentAdminId !== 'none' ? formParentAdminId : null,
          plan: formPlan,
          trialDays: formPlan === 'free_trial' ? formTrialDays : undefined,
          expiresAt:
            formPlan === 'free_trial' && formExpiresAt
              ? new Date(formExpiresAt).toISOString()
              : undefined,
          teamMembers: validTeamDrafts,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create photographer');

      const teamCount = data.data?.createdTeam?.length || 0;
      toast.success(
        teamCount > 0
          ? `Added ${formName} + ${teamCount} team member(s) with ${formPlan === 'unlimited' ? 'Unlimited' : `${formTrialDays}-day free`} subscription`
          : `Added ${formName} with ${formPlan === 'unlimited' ? 'Unlimited' : `${formTrialDays}-day free`} subscription`
      );
      setAddOpen(false);
      resetAddForm();
      fetchPhotographers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error creating photographer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadData = async (photographer?: PhotographerRecord) => {
    const key = photographer ? photographer._id : 'all';
    setDownloadingId(key);
    try {
      const url = photographer
        ? `/api/admin/photographers/export?photographerId=${photographer._id}`
        : '/api/admin/photographers/export';
      const res = await fetch(url);
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || 'Failed to export data');
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] ||
        (photographer
          ? `${(photographer.studioName || photographer.name || 'photographer').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-db-backup.json`
          : 'crm-all-photographers-db-backup.json');

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success(
        photographer
          ? `Downloaded database backup for ${photographer.studioName || photographer.name}`
          : 'Downloaded full separated backup for all photographers'
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to download backup');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleOpenAccess = (p: PhotographerRecord) => {
    setAccessUser(p);
    const available = p.role === 'admin' ? navItems : navItems.filter((i) => i.href !== '/team');
    if (p.allowedNavItems && Array.isArray(p.allowedNavItems) && p.allowedNavItems.length > 0) {
      setSelectedNavItems(p.allowedNavItems);
    } else {
      setSelectedNavItems(available.map((i) => i.href));
    }
  };

  const handleToggleUserGoogleCalendar = async (p: PhotographerRecord) => {
    const nextEnabled = p.googleCalendarEnabled === false;
    setPhotographers((prev) =>
      prev.map((item) =>
        item._id === p._id ? { ...item, googleCalendarEnabled: nextEnabled } : item
      )
    );
    try {
      const res = await fetch(`/api/admin/photographers/${p._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ googleCalendarEnabled: nextEnabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update Google Calendar access');
      toast.success(
        `${p.name}: Google Calendar ${nextEnabled ? 'enabled' : 'disabled'}`
      );
    } catch (err: unknown) {
      setPhotographers((prev) =>
        prev.map((item) =>
          item._id === p._id ? { ...item, googleCalendarEnabled: !nextEnabled } : item
        )
      );
      toast.error(err instanceof Error ? err.message : 'Failed to update Google Calendar access');
    }
  };

  const handleToggleNav = (href: string, checked: boolean) => {
    setSelectedNavItems((prev) =>
      checked ? (prev.includes(href) ? prev : [...prev, href]) : prev.filter((x) => x !== href)
    );
  };

  const handleSaveAccess = async () => {
    if (!accessUser) return;
    if (selectedNavItems.length === 0) {
      toast.error('Please keep at least one section enabled');
      return;
    }
    setSavingAccess(true);
    try {
      const res = await fetch(`/api/admin/photographers/${accessUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowedNavItems: selectedNavItems }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update section access');
      toast.success(`Updated visible sections for ${accessUser.name}`);
      setAccessUser(null);
      fetchPhotographers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update section access');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleSubscriptionAction = async (
    userId: string,
    subscriptionAction: string,
    days?: number,
    expiresAtIso?: string
  ) => {
    setSavingSub(true);
    try {
      const res = await fetch(`/api/admin/photographers/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscriptionAction, days, expiresAt: expiresAtIso }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update subscription');

      toast.success('Subscription updated');
      setSubUser(null);
      fetchPhotographers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update subscription');
    } finally {
      setSavingSub(false);
    }
  };

  const handleOpenEdit = (p: PhotographerRecord) => {
    setEditUser(p);
    setEditName(p.name);
    setEditStudioName(p.studioName || '');
    setEditSpecialty(p.specialty || 'Lead Photographer');
    setEditPhone(p.phone || '');
    setEditCity(p.city || '');
    setEditPassword('');
    setShowEditPassword(false);
    setEditAvatarUrl(p.avatarUrl || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/photographers/${editUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          studioName: editStudioName,
          specialty: editSpecialty,
          phone: editPhone,
          city: editCity,
          avatarUrl: editAvatarUrl,
          password: editPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update photographer');

      toast.success(`Updated ${editName}`);
      setEditUser(null);
      fetchPhotographers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error updating photographer');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (p: PhotographerRecord) => {
    try {
      const res = await fetch(`/api/admin/photographers/${p._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');
      toast.success(`${p.name} is now ${!p.isActive ? 'active' : 'deactivated'}`);
      fetchPhotographers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to toggle status');
    }
  };

  const handleDelete = async () => {
    if (!deletingUser) return;
    setDeletingLoading(true);
    try {
      const res = await fetch(`/api/admin/photographers/${deletingUser._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete');
      toast.success(`Deleted ${deletingUser.name}`);
      setDeletingUser(null);
      fetchPhotographers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleSaveAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profileNameDraft.trim() || adminProfile.name,
          avatarUrl: profileAvatarDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save profile');
      setAdminProfile({
        name: json.data.name || 'Super Admin',
        email: json.data.email || adminProfile.email,
        avatarUrl: json.data.avatarUrl || '',
      });
      setProfileModalOpen(false);
      toast.success('Profile & SEO image updated');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile photo');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAdminLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    window.location.href = '/portal-admin-access?logout=true';
  };

  const previewExpiryDate = useMemo(() => {
    if (formPlan === 'unlimited') return 'Never expires';
    if (formExpiresAt) return formatDateTime(formExpiresAt);
    const d = new Date(Date.now() + Math.max(1, formTrialDays) * 86400000);
    return formatDateTime(d.toISOString());
  }, [formPlan, formTrialDays, formExpiresAt]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0c0d0e] text-gray-900 dark:text-neutral-100">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#111317] border-b border-gray-200/80 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setProfileNameDraft(adminProfile.name);
                setProfileAvatarDraft(adminProfile.avatarUrl);
                setProfileModalOpen(true);
              }}
              className="w-10 h-10 rounded-2xl bg-[#111827] dark:bg-white text-white dark:text-[#111827] flex items-center justify-center overflow-hidden border border-gray-200 dark:border-neutral-700 cursor-pointer hover:opacity-90 transition-opacity shrink-0"
              title="Change Super Admin Profile & SEO Photo"
            >
              {adminProfile.avatarUrl ? (
                <img
                  src={adminProfile.avatarUrl}
                  alt={adminProfile.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-base tracking-tight">CRM Flow</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                  Super Admin
                </span>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-neutral-400 hidden sm:block">
                Wedding Photographer Teams &amp; Free Subscription Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                fetchGoogleConfig();
                setGcalModalOpen(true);
              }}
              className="rounded-2xl text-xs"
              title="Configure Google OAuth for 1-click user Calendar Sync"
            >
              <CalendarClock className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
              Google Calendar Setup
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setProfileNameDraft(adminProfile.name);
                setProfileAvatarDraft(adminProfile.avatarUrl);
                setProfileModalOpen(true);
              }}
              className="rounded-2xl text-xs"
              title="Set Profile Photo & SEO Image"
            >
              <ImageIcon className="w-3.5 h-3.5 mr-1.5" />
              Profile &amp; SEO Photo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={downloadingId === 'all'}
              onClick={() => handleDownloadData()}
              className="rounded-2xl text-xs"
              title="Download database backup separated by photographer"
            >
              {downloadingId === 'all' ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 mr-1.5" />
              )}
              Download All Data
            </Button>
            <Button asChild variant="outline" size="sm" className="rounded-2xl text-xs">
              <Link href="/login">
                <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                Studio Login
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleAdminLogout}
              className="rounded-2xl text-xs text-gray-600 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#111317] p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                Total Photographers
              </span>
              <div className="w-8 h-8 rounded-2xl bg-gray-100 dark:bg-neutral-800 flex items-center justify-center">
                <Users className="w-4 h-4 text-gray-700 dark:text-neutral-300" />
              </div>
            </div>
            <p className="text-2xl font-bold mt-2">{summary.totalCount}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              {studioAdmins.length} studio admin(s)
            </p>
          </div>

          <div className="bg-white dark:bg-[#111317] p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                Active Free Trials
              </span>
              <div className="w-8 h-8 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
            <p className="text-2xl font-bold mt-2 text-emerald-600 dark:text-emerald-400">
              {summary.activeTrials}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              +{summary.unlimitedCount} unlimited accounts
            </p>
          </div>

          <div className="bg-white dark:bg-[#111317] p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                Expiring Soon (≤5d)
              </span>
              <div className="w-8 h-8 rounded-2xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
            <p className="text-2xl font-bold mt-2 text-amber-600 dark:text-amber-400">
              {summary.expiringSoon}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Needs renewal soon</p>
          </div>

          <div className="bg-white dark:bg-[#111317] p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-neutral-400">
                Expired / Blocked
              </span>
              <div className="w-8 h-8 rounded-2xl bg-red-50 dark:bg-red-950/50 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
              </div>
            </div>
            <p className="text-2xl font-bold mt-2 text-red-600 dark:text-red-400">
              {summary.expiredCount}
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Access locked until renewed</p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-white dark:bg-[#111317] p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active Trials' },
                { id: 'expiring', label: 'Expiring Soon' },
                { id: 'expired', label: 'Expired' },
                { id: 'unlimited', label: 'Unlimited' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterTab(tab.id)}
                className={cn(
                  'px-3 py-1.5 rounded-2xl text-xs font-semibold transition-colors cursor-pointer',
                  filterTab === tab.id
                    ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827]'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search studio, photographer, city..."
                className="pl-9"
              />
            </div>

            <Button
              onClick={() => {
                resetAddForm();
                setAddOpen(true);
              }}
              className="rounded-2xl h-9 bg-[#111827] hover:bg-black dark:bg-white dark:text-[#111827] dark:hover:bg-neutral-200 text-xs font-semibold shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Add Photographer / Team
            </Button>
          </div>
        </div>

        {/* Photographers Table */}
        <div className="bg-white dark:bg-[#111317] rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
              <p className="text-xs text-gray-500">Loading wedding photographers...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-neutral-800 flex items-center justify-center mb-3">
                <Camera className="w-6 h-6 text-gray-400" />
              </div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                No photographers found
              </p>
              <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 max-w-sm">
                Add a wedding photography studio or individual photographer with a 30-day free subscription to get started.
              </p>
              <Button
                onClick={() => {
                  resetAddForm();
                  setAddOpen(true);
                }}
                className="mt-4 rounded-2xl text-xs bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add First Photographer
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50/70 dark:bg-neutral-900/60">
                    <TableHead className="text-xs font-semibold">Photographer / Studio</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-wider">Password</TableHead>
                    <TableHead className="text-xs font-semibold">Role &amp; Specialty</TableHead>
                    <TableHead className="text-xs font-semibold">Free Subscription</TableHead>
                    <TableHead className="text-xs font-semibold">Account</TableHead>
                    <TableHead className="text-xs font-semibold">Google Calendar</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const sub = p.subscriptionStatus;
                    const isExpiringSoon =
                      !sub.isExpired &&
                      !sub.isUnlimited &&
                      sub.daysRemaining !== null &&
                      sub.daysRemaining <= 5;

                    return (
                      <TableRow key={p._id} className="hover:bg-gray-50/50 dark:hover:bg-neutral-900/40">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="w-9 h-9 border border-gray-200 dark:border-neutral-700">
                              <AvatarImage src={p.avatarUrl || ''} alt={p.name} className="object-cover" />
                              <AvatarFallback className="text-xs font-bold bg-gray-100 dark:bg-neutral-800">
                                {getInitials(p.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                                  {p.name}
                                </span>
                                {p.studioName && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 dark:bg-neutral-800 dark:text-neutral-300">
                                    <Building2 className="w-2.5 h-2.5" />
                                    {p.studioName}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                                {p.email}
                              </div>
                              {(p.phone || p.city) && (
                                <div className="flex items-center gap-3 mt-0.5 text-[11px] text-gray-400">
                                  {p.phone && (
                                    <span className="inline-flex items-center gap-1">
                                      <Phone className="w-3 h-3" />
                                      {p.phone}
                                    </span>
                                  )}
                                  {p.city && (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3 h-3" />
                                      {p.city}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] border border-gray-200 dark:border-neutral-800 bg-gray-50/70 dark:bg-neutral-900/70 text-xs">
                            <KeyRound className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            {p.plainPassword ? (
                              <>
                                <span className="font-mono text-gray-800 dark:text-neutral-200 min-w-[92px]">
                                  {revealedPasswords[p._id] ? p.plainPassword : '••••••••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedPasswords((prev) => ({
                                      ...prev,
                                      [p._id]: !prev[p._id],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                                >
                                  {revealedPasswords[p._id] ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Hide</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Show</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(p.plainPassword || '');
                                    toast.success('Password copied');
                                  }}
                                  className="p-0.5 text-gray-400 hover:text-gray-800 dark:hover:text-white cursor-pointer"
                                  title="Copy password"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-gray-400 italic">Reset to view</span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="space-y-1">
                            <span
                              className={cn(
                                'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
                                p.role === 'admin'
                                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                                  : 'bg-gray-100 text-gray-700 dark:bg-neutral-800 dark:text-neutral-300'
                              )}
                            >
                              {p.role === 'admin' ? 'Studio Admin' : 'Photographer'}
                            </span>
                            {p.specialty && (
                              <div className="text-xs text-gray-600 dark:text-neutral-300">
                                {p.specialty}
                              </div>
                            )}
                            {p.parentStudioName && (
                              <div className="text-[11px] text-gray-400">
                                Team: {p.parentStudioName}
                              </div>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          {sub.isUnlimited ? (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                              <InfinityIcon className="w-3.5 h-3.5" />
                              {sub.isLegacy ? 'Active (Legacy)' : 'Unlimited'}
                            </div>
                          ) : sub.isExpired ? (
                            <div className="space-y-0.5">
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-semibold">
                                <XCircle className="w-3.5 h-3.5" />
                                {sub.isSuspended ? 'Suspended' : 'Expired'}
                              </div>
                              {sub.expiresAt && (
                                <div className="text-[11px] text-gray-400">
                                  Ended {formatDate(sub.expiresAt)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <div
                                className={cn(
                                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-2xl text-xs font-semibold',
                                  isExpiringSoon
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                )}
                              >
                                <Clock className="w-3.5 h-3.5" />
                                {sub.timeRemainingLabel || `${sub.daysRemaining} day${sub.daysRemaining === 1 ? '' : 's'} left`}
                              </div>
                              {sub.expiresAt && (
                                <div className="text-[11px] text-gray-400">
                                  Until {formatDateTime(sub.expiresAt)}
                                </div>
                              )}
                            </div>
                          )}
                        </TableCell>

                        <TableCell>
                          <button
                            onClick={() => handleToggleActive(p)}
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer',
                              p.isActive
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-neutral-800 dark:text-neutral-400'
                            )}
                          >
                            {p.isActive ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" /> Active
                              </>
                            ) : (
                              <>
                                <Ban className="w-3 h-3" /> Disabled
                              </>
                            )}
                          </button>
                        </TableCell>

                        <TableCell>
                          <div className="inline-flex items-center gap-2">
                            <Switch
                              checked={p.googleCalendarEnabled !== false}
                              onCheckedChange={() => handleToggleUserGoogleCalendar(p)}
                              aria-label={`Toggle Google Calendar for ${p.name}`}
                            />
                            <span
                              className={cn(
                                'text-[11px] font-bold',
                                p.googleCalendarEnabled !== false
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-gray-400 dark:text-neutral-500'
                              )}
                            >
                              {p.googleCalendarEnabled !== false ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenAccess(p)}
                              className="h-8 rounded-2xl text-xs"
                              title="Show or hide sidebar sections"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5 mr-1" />
                              Sections
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSubUser(p);
                                setCustomDays(30);
                                setCustomDateTime(
                                  p.subscriptionStatus.expiresAt
                                    ? toDateTimeLocalValue(p.subscriptionStatus.expiresAt)
                                    : toDateTimeLocalValue(new Date(Date.now() + 30 * 86400000))
                                );
                              }}
                              className="h-8 rounded-2xl text-xs"
                            >
                              <CalendarClock className="w-3.5 h-3.5 mr-1" />
                              Subscription
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={downloadingId === p._id}
                              onClick={() => handleDownloadData(p)}
                              className="h-8 w-8 p-0 rounded-2xl text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              title="Download photographer database backup"
                            >
                              {downloadingId === p._id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenEdit(p)}
                              className="h-8 w-8 p-0 rounded-2xl"
                              title="Edit photographer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletingUser(p)}
                              className="h-8 w-8 p-0 rounded-2xl text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Delete photographer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </main>

      {/* Add Photographer / Team Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="w-5 h-5" />
              Add Wedding Photographer / Team
            </DialogTitle>
            <DialogDescription>
              Create a photographer or studio team account and assign their free subscription duration.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreatePhotographer} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Account Role</Label>
                <Select
                  value={formRole}
                  onValueChange={(v: 'admin' | 'staff') => {
                    setFormRole(v);
                    setFormSpecialty(v === 'admin' ? 'Studio Owner' : 'Lead Photographer');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Studio Admin (Team Owner)</SelectItem>
                    <SelectItem value="staff">Photographer (Team Member)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Studio / Team Name</Label>
                <Input
                  placeholder="e.g. Lumiere Wedding Films"
                  value={formStudioName}
                  onChange={(e) => setFormStudioName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Photographer Name *</Label>
                <Input
                  placeholder="Full name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Specialty</Label>
                <Select value={formSpecialty} onValueChange={setFormSpecialty}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPECIALTIES.map((sp) => (
                      <SelectItem key={sp} value={sp}>
                        {sp}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Email Address *</Label>
                <Input
                  type="email"
                  placeholder="photographer@studio.com"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Login Password *</Label>
                  <button
                    type="button"
                    onClick={() => {
                      const pw = generateStrongPassword();
                      setFormPassword(pw);
                      setShowAddPassword(true);
                      toast.success('Generated password');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>Generate</span>
                  </button>
                </div>
                <div className="relative flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Input
                      type={showAddPassword ? 'text' : 'password'}
                      placeholder="Min 4 characters"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="pr-16 font-mono text-xs"
                      required
                      minLength={4}
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowAddPassword((v) => !v)}
                        className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                        title={showAddPassword ? 'Hide password' : 'Show password'}
                      >
                        {showAddPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      {formPassword && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(formPassword);
                            toast.success('Password copied');
                          }}
                          className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                          title="Copy password"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Profile Photo Upload for Photographer */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800">
              <Avatar className="w-11 h-11 border border-gray-200 dark:border-neutral-700 shrink-0">
                <AvatarImage src={formAvatarUrl || ''} alt="Profile" className="object-cover" />
                <AvatarFallback className="text-xs font-bold bg-white dark:bg-neutral-800">
                  {formName ? getInitials(formName) : <Camera className="w-4 h-4 text-gray-400" />}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-gray-900 dark:text-white">Profile Photo (Optional)</p>
                <p className="text-[11px] text-gray-400 truncate">Shown on their CRM profile header</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {formAvatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setFormAvatarUrl('')}
                    className="h-8 text-xs text-red-500 rounded-xl"
                  >
                    Remove
                  </Button>
                )}
                <label className="h-8 px-3 rounded-xl border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-neutral-700">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const dataUrl = await readImageFileAsDataUrl(f);
                        setFormAvatarUrl(dataUrl);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Invalid image');
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phone Number</Label>
                <Input
                  placeholder="+91 98765 43210"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>City / Hub</Label>
                <Input
                  placeholder="e.g. Kochi, Mumbai, Jaipur"
                  value={formCity}
                  onChange={(e) => setFormCity(e.target.value)}
                />
              </div>
            </div>

            {formRole === 'staff' && studioAdmins.length > 0 && (
              <div className="space-y-1.5">
                <Label>Assign to Studio Team (Optional)</Label>
                <Select value={formParentAdminId} onValueChange={setFormParentAdminId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Independent photographer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Independent (No Parent Studio)</SelectItem>
                    {studioAdmins.map((adm) => (
                      <SelectItem key={adm._id} value={adm._id}>
                        {adm.studioName ? `${adm.studioName} (${adm.name})` : adm.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Free Subscription Time Section */}
            <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    Free Subscription Time
                  </span>
                </div>
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Expires: {previewExpiryDate}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {TRIAL_PRESETS.map((preset) => (
                  <button
                    type="button"
                    key={preset.value}
                    onClick={() => {
                      setFormPlan('free_trial');
                      setFormTrialDays(preset.value);
                      setFormExpiresAt(
                        toDateTimeLocalValue(new Date(Date.now() + preset.value * 86400000))
                      );
                    }}
                    className={cn(
                      'px-3 py-1.5 rounded-2xl text-xs font-semibold transition-colors cursor-pointer',
                      formPlan === 'free_trial' && formTrialDays === preset.value
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 border border-gray-200 dark:border-neutral-700 hover:bg-gray-50'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setFormPlan('unlimited')}
                  className={cn(
                    'px-3 py-1.5 rounded-2xl text-xs font-semibold transition-colors cursor-pointer',
                    formPlan === 'unlimited'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 border border-gray-200 dark:border-neutral-700 hover:bg-gray-50'
                  )}
                >
                  Unlimited
                </button>
              </div>

              {formPlan === 'free_trial' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Custom Days</Label>
                    <Input
                      type="number"
                      min={1}
                      max={3650}
                      value={formTrialDays}
                      onChange={(e) => {
                        const d = Math.max(1, Number(e.target.value) || 30);
                        setFormTrialDays(d);
                        setFormExpiresAt(toDateTimeLocalValue(new Date(Date.now() + d * 86400000)));
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Exact Expiry Date &amp; Time</Label>
                    <Input
                      type="datetime-local"
                      value={formExpiresAt}
                      onChange={(e) => setFormExpiresAt(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Optional: Add Team Members with this Studio */}
            {formRole === 'admin' && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-xs font-semibold">
                      Add Photographers to this Studio Team (Optional)
                    </Label>
                    <p className="text-[11px] text-gray-400">
                      Each team member will also receive the same subscription duration.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddTeamDraft}
                    className="rounded-2xl text-xs h-8"
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                    Add Member
                  </Button>
                </div>

                {teamDrafts.map((member, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-600 dark:text-neutral-300">
                        Team Photographer #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTeamDraft(idx)}
                        className="text-xs text-red-500 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Input
                        placeholder="Photographer Name *"
                        value={member.name}
                        onChange={(e) => handleUpdateTeamDraft(idx, 'name', e.target.value)}
                      />
                      <Input
                        type="email"
                        placeholder="Email *"
                        value={member.email}
                        onChange={(e) => handleUpdateTeamDraft(idx, 'email', e.target.value)}
                      />
                      <div className="flex items-center gap-1">
                        <Input
                          type="text"
                          placeholder="Password *"
                          value={member.password}
                          onChange={(e) => handleUpdateTeamDraft(idx, 'password', e.target.value)}
                          className="font-mono flex-1"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateTeamDraft(idx, 'password', generateStrongPassword())
                          }
                          className="h-9 px-2 rounded-[8px] border border-gray-200 dark:border-neutral-700 bg-gray-100/80 dark:bg-neutral-800/80 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1 cursor-pointer shrink-0"
                          title="Generate password"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>Gen</span>
                        </button>
                      </div>
                      <Select
                        value={member.specialty}
                        onValueChange={(v) => handleUpdateTeamDraft(idx, 'specialty', v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SPECIALTIES.map((sp) => (
                            <SelectItem key={sp} value={sp}>
                              {sp}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                className="rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-2xl bg-[#111827] hover:bg-black dark:bg-white dark:text-[#111827]"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                Create Account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manage Subscription Modal */}
      <Dialog open={Boolean(subUser)} onOpenChange={(o) => !o && setSubUser(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="w-5 h-5" />
              Manage Subscription
            </DialogTitle>
            <DialogDescription>
              {subUser?.name} {subUser?.studioName ? `(${subUser.studioName})` : ''}
            </DialogDescription>
          </DialogHeader>

          {subUser && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-500">Current Status:</span>
                  <span className="font-bold">
                    {subUser.subscriptionStatus.isUnlimited
                      ? 'Unlimited'
                      : subUser.subscriptionStatus.isExpired
                      ? subUser.subscriptionStatus.isSuspended
                        ? 'Suspended'
                        : 'Expired'
                      : `Active (${subUser.subscriptionStatus.timeRemainingLabel || `${subUser.subscriptionStatus.daysRemaining} days left`})`}
                  </span>
                </div>
                {subUser.subscriptionStatus.expiresAt && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Expiry Date &amp; Time:</span>
                    <span className="font-medium">
                      {formatDateTime(subUser.subscriptionStatus.expiresAt)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Quick Extend Subscription</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[7, 15, 30].map((d) => (
                    <Button
                      key={d}
                      type="button"
                      variant="outline"
                      disabled={savingSub}
                      onClick={() => handleSubscriptionAction(subUser._id, 'extend_days', d)}
                      className="rounded-2xl text-xs"
                    >
                      +{d} Days
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Reset Trial to Custom Days (from today)</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={3650}
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(1, Number(e.target.value) || 30))}
                  />
                  <Button
                    type="button"
                    disabled={savingSub}
                    onClick={() => handleSubscriptionAction(subUser._id, 'set_days', customDays)}
                    className="h-9 rounded-[8px] text-xs bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
                  >
                    Set {customDays}d
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Set Exact Expiry Date &amp; Time</Label>
                <div className="flex gap-2">
                  <Input
                    type="datetime-local"
                    value={customDateTime}
                    onChange={(e) => setCustomDateTime(e.target.value)}
                  />
                  <Button
                    type="button"
                    disabled={savingSub || !customDateTime}
                    onClick={() =>
                      handleSubscriptionAction(
                        subUser._id,
                        'set_datetime',
                        undefined,
                        new Date(customDateTime).toISOString()
                      )
                    }
                    className="h-9 rounded-[8px] text-xs bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                  >
                    Apply Date &amp; Time
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 dark:border-neutral-800">
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingSub}
                  onClick={() => handleSubscriptionAction(subUser._id, 'set_unlimited')}
                  className="rounded-2xl text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 dark:text-emerald-300 dark:border-emerald-800/60"
                >
                  <InfinityIcon className="w-3.5 h-3.5 mr-1.5" />
                  Make Unlimited
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingSub}
                  onClick={() => handleSubscriptionAction(subUser._id, 'expire_now')}
                  className="rounded-2xl text-xs text-red-600 border-red-200 hover:bg-red-50 dark:text-red-400 dark:border-red-900/60"
                >
                  <XCircle className="w-3.5 h-3.5 mr-1.5" />
                  Expire Now
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Photographer Modal */}
      <Dialog open={Boolean(editUser)} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Photographer Details</DialogTitle>
            <DialogDescription>{editUser?.email}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800">
              <Avatar className="w-11 h-11 border border-gray-200 dark:border-neutral-700 shrink-0">
                <AvatarImage src={editAvatarUrl || ''} alt={editName} className="object-cover" />
                <AvatarFallback className="text-xs font-bold bg-white dark:bg-neutral-800">
                  {editName ? getInitials(editName) : 'U'}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-gray-900 dark:text-white">Profile Photo</p>
                <p className="text-[11px] text-gray-400 truncate">Displayed in Super Admin &amp; CRM Header</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {editAvatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditAvatarUrl('')}
                    className="h-8 text-xs text-red-500 rounded-xl"
                  >
                    Remove
                  </Button>
                )}
                <label className="h-8 px-3 rounded-xl border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-neutral-700">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const dataUrl = await readImageFileAsDataUrl(f);
                        setEditAvatarUrl(dataUrl);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Invalid image');
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Studio Name</Label>
              <Input
                value={editStudioName}
                onChange={(e) => setEditStudioName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Specialty</Label>
              <Select value={editSpecialty} onValueChange={setEditSpecialty}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SPECIALTIES.map((sp) => (
                    <SelectItem key={sp} value={sp}>
                      {sp}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Reset Password (optional)</Label>
                <button
                  type="button"
                  onClick={() => {
                    const pw = generateStrongPassword();
                    setEditPassword(pw);
                    setShowEditPassword(true);
                    toast.success('Generated new password');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Generate</span>
                </button>
              </div>
              <div className="relative">
                <Input
                  type={showEditPassword ? 'text' : 'password'}
                  placeholder="Leave blank to keep current"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="rounded-2xl pr-16 font-mono text-xs"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((v) => !v)}
                    className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                    title={showEditPassword ? 'Hide password' : 'Show password'}
                  >
                    {showEditPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  {editPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(editPassword);
                        toast.success('Password copied');
                      }}
                      className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                      title="Copy password"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditUser(null)}
                className="rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingEdit}
                className="rounded-2xl bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
              >
                {savingEdit ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manage Visible Sections Modal */}
      <Dialog open={Boolean(accessUser)} onOpenChange={(o) => !o && setAccessUser(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              Visible Sections — {accessUser?.name}
            </DialogTitle>
            <DialogDescription>
              Choose which sidebar sections are shown or hidden for this photographer account.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">
                {selectedNavItems.length} section(s) enabled
              </span>
              <button
                type="button"
                onClick={() => {
                  const available =
                    accessUser?.role === 'admin'
                      ? navItems
                      : navItems.filter((i) => i.href !== '/team');
                  setSelectedNavItems(available.map((i) => i.href));
                }}
                className="font-semibold text-[#111827] dark:text-white hover:underline cursor-pointer"
              >
                Show All
              </button>
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {(accessUser?.role === 'admin'
                ? navItems
                : navItems.filter((i) => i.href !== '/team')
              ).map((item) => {
                const Icon = item.icon;
                const isChecked = selectedNavItems.includes(item.href);
                return (
                  <div
                    key={item.href}
                    className="flex items-center justify-between p-2.5 rounded-2xl border border-gray-100 dark:border-neutral-800 bg-gray-50/60 dark:bg-neutral-900/40"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-gray-500" />
                      <div>
                        <p className="text-xs font-semibold text-gray-900 dark:text-white">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-gray-400">{item.description}</p>
                      </div>
                    </div>
                    <Switch
                      checked={isChecked}
                      onCheckedChange={(checked) => handleToggleNav(item.href, checked)}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAccessUser(null)}
              className="rounded-2xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveAccess}
              disabled={savingAccess}
              className="rounded-2xl bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
            >
              {savingAccess ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
              Save Sections
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Super Admin Profile & SEO Image Modal */}
      <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5" />
              Super Admin Profile &amp; SEO Photo
            </DialogTitle>
            <DialogDescription>
              This photo is used as your Super Admin profile picture, default CRM avatar, and site SEO / OpenGraph preview image.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAdminProfile} className="space-y-4">
            <div className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-gray-50 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800">
              <div className="w-24 h-24 rounded-2xl bg-[#111827] dark:bg-white text-white dark:text-[#111827] flex items-center justify-center overflow-hidden border border-gray-200 dark:border-neutral-700 shadow-xs">
                {profileAvatarDraft ? (
                  <img
                    src={profileAvatarDraft}
                    alt="Profile & SEO preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ShieldCheck className="w-10 h-10" />
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="h-8 px-3 rounded-xl bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{profileAvatarDraft ? 'Change Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const dataUrl = await readImageFileAsDataUrl(f);
                        setProfileAvatarDraft(dataUrl);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Invalid image');
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {profileAvatarDraft && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setProfileAvatarDraft('')}
                    className="h-8 rounded-xl text-xs text-red-600"
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-gray-400 text-center">
                Served publicly at <code className="font-mono">/api/seo-image</code> for social previews &amp; favicon.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Super Admin Name</Label>
              <Input
                value={profileNameDraft}
                onChange={(e) => setProfileNameDraft(e.target.value)}
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingProfile}
                className="rounded-2xl bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
              >
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                Save Photo &amp; Profile
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Google Calendar Platform OAuth Setup Modal */}
      <Dialog open={gcalModalOpen} onOpenChange={setGcalModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Google Calendar OAuth Setup (1-Click Sync)</DialogTitle>
            <DialogDescription>
              Set these Google Cloud OAuth credentials once so every studio user can connect their Google Calendar with a single click.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveGoogleConfig} className="space-y-3.5 pt-1">
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800">
              <div>
                <p className="text-xs font-bold text-gray-900 dark:text-white">
                  Enable Google Calendar Button
                </p>
                <p className="text-[11px] text-gray-500 dark:text-neutral-400">
                  Show 1-click Google Calendar connect &amp; real-time Booked sync for studios
                </p>
              </div>
              <Switch
                checked={gcalEnabled}
                disabled={togglingGcal}
                onCheckedChange={handleToggleGoogleEnabled}
              />
            </div>

            <div className="p-3 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-gray-800 dark:text-neutral-200">
                  Authorized Redirect URI (Add in Google Cloud Console)
                </span>
                {gcalRedirectUri && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(gcalRedirectUri);
                      toast.success('Redirect URI copied');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                )}
              </div>
              <code className="block text-[11px] font-mono text-gray-700 dark:text-neutral-300 break-all">
                {gcalRedirectUri || 'https://<your-domain>/api/integrations/google/callback'}
              </code>
            </div>

            {gcalSource === 'env' && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                Currently loaded from environment variables (`GOOGLE_CLIENT_ID`). Saving below overrides/adds DB fallback only when env vars are unset.
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Google Client ID *</Label>
              <Input
                value={gcalClientId}
                onChange={(e) => setGcalClientId(e.target.value)}
                placeholder="xxxxxx.apps.googleusercontent.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                Google Client Secret {gcalConfigured && gcalSource === 'db' ? '(Leave blank to keep saved)' : '*'}
              </Label>
              <Input
                type="password"
                value={gcalClientSecret}
                onChange={(e) => setGcalClientSecret(e.target.value)}
                placeholder="GOCSPX-..."
                required={!gcalConfigured || gcalSource !== 'db'}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGcalModalOpen(false)}
                className="rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingGcal}
                className="rounded-2xl bg-[#111827] text-white dark:bg-white dark:text-[#111827]"
              >
                {savingGcal ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                Save OAuth Credentials
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingUser)}
        onOpenChange={(o) => !o && setDeletingUser(null)}
        title="Delete Photographer Account"
        description={`Are you sure you want to permanently delete ${deletingUser?.name}? This action cannot be undone.`}
        onConfirm={handleDelete}
        loading={deletingLoading}
        confirmLabel="Delete Account"
        variant="destructive"
      />
    </div>
  );
}
