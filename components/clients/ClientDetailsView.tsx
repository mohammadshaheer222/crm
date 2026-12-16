'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MessageSquare,
  History,
  Archive,
  Trash2,
  Send,
  Edit2,
  Check,
  X,
  Sparkles,
  MessageCircle,
  Phone,
  Calendar,
  IndianRupee,
  RotateCcw,
  MapPin,
  Upload,
  Loader2,
  Package,
  Share2,
  ExternalLink,
  Receipt,
  Clock,
  Copy,
  MoreVertical,
  CheckCircle2,
  FileText,
  ChevronRight,
  Users,
  Camera,
  BookOpen,
  Plus,
} from 'lucide-react';
import { Client, Status, Activity } from '@/types';
import { DatePicker } from '@/components/ui/date-picker';
import { useAuth } from '@/hooks/useAuth';
import { NoteItem } from '@/components/clients/NoteItem';
import { DeliverableTracker } from '@/components/clients/DeliverableTracker';
import { PaymentInstallmentsCard } from '@/components/clients/PaymentInstallmentsCard';
import { CrewAssignmentCard } from '@/components/clients/CrewAssignmentCard';
import { InvoiceModal } from '@/components/clients/InvoiceModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDate, formatDateTime, timeAgo } from '@/lib/utils';
import { openWhatsApp, formatBookingSummaryWhatsAppMessage } from '@/lib/whatsapp';
import { WhatsAppModal } from '@/components/clients/WhatsAppModal';
import { ALL_DISTRICT_OPTIONS } from '@/lib/geoTracking';
import { toast } from 'sonner';

interface ClientDetailsViewProps {
  id: string;
  isDrawer?: boolean;
  onClose?: () => void;
  onClientUpdated?: () => void;
  onClientDeleted?: () => void;
}

export function ClientDetailsView({
  id,
  isDrawer = false,
  onClose,
  onClientUpdated,
  onClientDeleted,
}: ClientDetailsViewProps) {
  const router = useRouter();
  const { user } = useAuth();

  const [client, setClient] = useState<Client | null>(null);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  // Notes
  const [newNote, setNewNote] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [eventProgramsInput, setEventProgramsInput] = useState<Array<{ date: string; program: string }>>([
    { date: '', program: '' },
  ]);
  const [districtInput, setDistrictInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [advanceInput, setAdvanceInput] = useState('');

  // Package scope state
  const [editingPackage, setEditingPackage] = useState(false);
  const [packageInput, setPackageInput] = useState('');
  const [savingPackage, setSavingPackage] = useState(false);
  const [extractingPdfClient, setExtractingPdfClient] = useState(false);
  const clientPdfInputRef = useRef<HTMLInputElement>(null);

  // Delete modal
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // WhatsApp modal
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);

  // Invoice modal
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [portalCopied, setPortalCopied] = useState(false);

  // Fetch client details
  const fetchClientData = async () => {
    try {
      const [clientRes, statusesRes, actRes] = await Promise.all([
        fetch(`/api/clients/${id}`),
        fetch('/api/statuses'),
        fetch(`/api/activity?clientId=${id}`),
      ]);

      if (!clientRes.ok) {
        throw new Error('Client not found');
      }

      const clientData = await clientRes.json();
      const statusData = await statusesRes.json();

      const getEventList = (c: Client): Array<{ date: string; program: string }> => {
        if (Array.isArray(c.eventPrograms) && c.eventPrograms.length > 0) {
          return c.eventPrograms.map((ep) => ({
            date: ep.date || '',
            program: ep.program || '',
          }));
        }
        if (Array.isArray(c.dates) && c.dates.length > 0) {
          return c.dates.map((d) => ({ date: d || '', program: '' }));
        }
        if (c.date) return [{ date: c.date, program: '' }];
        return [{ date: '', program: '' }];
      };

      setClient(clientData.data);
      setNameInput(clientData.data.name || '');
      setPhoneInput(clientData.data.phone || '');
      setEventProgramsInput(getEventList(clientData.data));
      setDistrictInput(clientData.data.district || '');
      setLocationInput(clientData.data.location || '');
      setPriceInput(String(clientData.data.workPrice || 0));
      setAdvanceInput(String(clientData.data.advancePaid || 0));
      setPackageInput(clientData.data.packageDetails || '');
      setStatuses(statusData.data || []);

      if (actRes.ok) {
        const ad = await actRes.json();
        setActivities(ad.data || []);
      }
    } catch {
      toast.error('Failed to load client profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchClientData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleStatusChange = async (newStatusId: string) => {
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statusId: newStatusId }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      toast.success('Stage updated');
      fetchClientData();
      onClientUpdated?.();
    } catch {
      toast.error('Could not update status');
    }
  };

  const handleSaveAllDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    const p = parseFloat(priceInput) || 0;
    const a = parseFloat(advanceInput) || 0;
    let st = 'unpaid';
    if (a > 0 && p > 0 && a >= p) st = 'fully-paid';
    else if (a > 0) st = 'advance-received';

    const cleanedEvents = eventProgramsInput
      .map((ep) => ({ date: ep.date.trim(), program: ep.program.trim() }))
      .filter((ep) => Boolean(ep.date));
    if (cleanedEvents.length === 0) {
      toast.error('At least one event date is required');
      setSavingEdit(false);
      return;
    }

    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.trim(),
          phone: phoneInput.trim(),
          date: cleanedEvents[0].date,
          dates: cleanedEvents.map((ep) => ep.date),
          eventPrograms: cleanedEvents,
          district: districtInput.trim() || undefined,
          location: locationInput.trim() || undefined,
          workPrice: p,
          advancePaid: a,
          paymentStatus: st,
        }),
      });
      if (!res.ok) throw new Error('Failed to update client details');
      toast.success('Client details updated');
      setEditModalOpen(false);
      fetchClientData();
    } catch {
      toast.error('Could not save details');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSavePackage = async () => {
    setSavingPackage(true);
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageDetails: packageInput.trim() }),
      });
      if (!res.ok) throw new Error('Failed to update package details');
      toast.success('Package scope updated');
      setEditingPackage(false);
      fetchClientData();
    } catch {
      toast.error('Could not update package details');
    } finally {
      setSavingPackage(false);
    }
  };

  const handleClientPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Please upload a valid PDF quotation');
      return;
    }

    setExtractingPdfClient(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/pdf-extract', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to extract text from PDF');
      }

      const extracted = data.text;
      setPackageInput((prev) => (prev ? `${prev}\n\n${extracted}` : extracted));
      setEditingPackage(true);
      toast.success(`Converted ${file.name} to package scope text`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error extracting PDF';
      toast.error(msg);
    } finally {
      setExtractingPdfClient(false);
      if (clientPdfInputRef.current) clientPdfInputRef.current.value = '';
    }
  };

  const handleMoveToNew = async () => {
    const newStatus =
      statuses.find((s) => s.name.toLowerCase() === 'new') ||
      statuses.find((s) => s.isDefault) ||
      statuses[0];
    if (!newStatus) return;
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statusId: newStatus._id }),
      });
      if (!res.ok) throw new Error('Failed to move to New');
      toast.success('Moved client back to New');
      fetchClientData();
    } catch {
      toast.error('Could not move to New');
    }
  };

  const handleWhatsApp = () => {
    if (!client?.phone) {
      toast.error('No phone number saved. Please add a phone number first.');
      return;
    }
    setWhatsAppModalOpen(true);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    setSubmittingNote(true);
    try {
      const res = await fetch(`/api/clients/${id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newNote.trim() }),
      });
      if (!res.ok) throw new Error('Failed to add note');
      toast.success('Note added');
      setNewNote('');
      fetchClientData();
    } catch {
      toast.error('Could not add note');
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      const res = await fetch(`/api/clients/${id}/notes/${noteId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete note');
      toast.success('Note deleted');
      fetchClientData();
    } catch {
      toast.error('Could not delete note');
    }
  };

  const handleToggleArchive = async () => {
    if (!client) return;
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isArchived: !client.isArchived }),
      });
      if (!res.ok) throw new Error('Failed to toggle archive');
      toast.success(client.isArchived ? 'Client restored from archive' : 'Client moved to archive');
      fetchClientData();
    } catch {
      toast.error('Could not update archive status');
    }
  };

  const handleDeleteClient = async () => {
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/clients/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete client');
      toast.success('Client deleted');
      if (isDrawer && onClientDeleted) {
        onClientDeleted();
      } else {
        router.push('/clients');
      }
    } catch {
      toast.error('Could not delete client');
      setDeleteLoading(false);
    }
  };

  const handleSendBookingSummary = () => {
    if (!client?.phone) {
      toast.error('No phone number saved for this client.');
      return;
    }
    const portalUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/portal/${client._id}`
        : undefined;

    const message = formatBookingSummaryWhatsAppMessage({
      name: client.name,
      date: client.date,
      workPrice: client.workPrice,
      advancePaid: client.advancePaid,
      portalUrl,
    });

    openWhatsApp(client.phone, client.name, message);
  };

  const handleCopyPortalLink = () => {
    if (typeof window !== 'undefined' && client) {
      const url = `${window.location.origin}/portal/${client._id}`;
      navigator.clipboard.writeText(url);
      setPortalCopied(true);
      toast.success('Client Portal link copied!');
      setTimeout(() => setPortalCopied(false), 2500);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-9 h-9 animate-spin text-[var(--primary)] mx-auto" />
        <p className="text-xs font-bold text-gray-500 dark:text-neutral-400 uppercase tracking-wider">
          Loading client profile...
        </p>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="py-20 text-center max-w-md mx-auto space-y-4 px-4">
        <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto text-gray-400">
          <Package className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-gray-900">Client record not found</h2>
        <p className="text-xs text-gray-500">
          This client record may have been deleted or does not exist in your workspace.
        </p>
        <Button asChild variant="outline" className="mt-2 text-xs rounded-2xl">
          <Link href="/clients">Return to Leads</Link>
        </Button>
      </div>
    );
  }

  const currentStatusId =
    typeof client.status === 'object' ? client.status._id : client.status;
  const balanceDue = Math.max(0, (client.workPrice || 0) - (client.advancePaid || 0));

  // Compute days until or elapsed
  let shootDateBadge = null;
  if (client.date) {
    const shoot = new Date(client.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    shoot.setHours(0, 0, 0, 0);
    const diffDays = Math.round((shoot.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      shootDateBadge = <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">Today! 📸</span>;
    } else if (diffDays === 1) {
      shootDateBadge = <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">Tomorrow ⏳</span>;
    } else if (diffDays > 1) {
      shootDateBadge = <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">In {diffDays} days</span>;
    } else {
      shootDateBadge = <span className="text-[10px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{Math.abs(diffDays)} days ago</span>;
    }
  }

  const openEditModal = () => {
    setNameInput(client.name || '');
    setPhoneInput(client.phone || '');
    if (Array.isArray(client.eventPrograms) && client.eventPrograms.length > 0) {
      setEventProgramsInput(
        client.eventPrograms.map((ep) => ({
          date: ep.date || '',
          program: ep.program || '',
        }))
      );
    } else if (Array.isArray(client.dates) && client.dates.length > 0) {
      setEventProgramsInput(client.dates.map((d) => ({ date: d || '', program: '' })));
    } else if (client.date) {
      setEventProgramsInput([{ date: client.date, program: '' }]);
    } else {
      setEventProgramsInput([{ date: '', program: '' }]);
    }
    setDistrictInput(client.district || '');
    setLocationInput(client.location || '');
    setPriceInput(String(client.workPrice || 0));
    setAdvanceInput(String(client.advancePaid || 0));
    setEditModalOpen(true);
  };

  return (
    <div className={`w-full max-w-full overflow-x-hidden min-w-0 space-y-5 font-sans ${isDrawer ? 'pb-6' : 'pb-16'}`}>
      {/* 1. Header Toolbar (Mobile-first, clean, intuitive UX) */}
      <div className="bg-white dark:bg-[#14171d] p-4 sm:p-6 rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none space-y-4 animate-fade-up">
        {/* Top: Breadcrumb & Booked Date */}
        <div className="flex items-center justify-between text-xs gap-2">
          {isDrawer ? (
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-8 px-2 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white rounded-[10px] flex items-center gap-1.5 cursor-pointer -ml-1"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white rounded-[10px] flex items-center gap-1"
              >
                <Link href={`/clients/${id}`}>
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Full Page</span>
                </Link>
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/clients')}
              className="h-8 px-2 text-xs font-semibold text-gray-500 hover:text-gray-900 rounded-2xl flex items-center gap-1.5 cursor-pointer -ml-1"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Leads</span>
            </Button>
          )}

          <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 dark:bg-neutral-800 px-2.5 py-1 rounded-full">
            Booked on {formatDate(client.createdAt)}
          </span>

          {client.crew && client.crew.length > 0 && (
            <span className="text-[11px] font-bold text-[#111827] dark:text-white bg-gray-100 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 px-2.5 py-1 rounded-full flex items-center gap-1.5">
              <Users className="w-3 h-3 text-[#111827] dark:text-white" />
              <span>{client.crew.length} Crew Assigned</span>
            </span>
          )}
        </div>

        {/* Lead Name & Interactive Stage Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight truncate">
              {client.name || 'Unnamed Lead'}
            </h1>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 bg-gray-50 dark:bg-neutral-800/60 p-1.5 sm:p-0 rounded-2xl sm:bg-transparent">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider pl-1 sm:pl-0">
              Stage:
            </span>
            <Select value={currentStatusId} onValueChange={handleStatusChange}>
              <SelectTrigger className="h-9 min-w-[140px] sm:w-[170px] bg-white sm:bg-gray-50 dark:bg-neutral-800 font-bold text-xs border border-gray-200/80 rounded-2xl px-3 shadow-2xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl font-sans">
                {statuses.map((s) => (
                  <SelectItem key={s._id} value={s._id} className="text-xs font-semibold cursor-pointer">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Action Buttons: Never wraps or breaks on mobile */}
        <div className="flex items-center gap-2 w-full pt-1">
          {client.phone && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-10 px-3 sm:px-3.5 rounded-2xl text-xs font-bold gap-1.5 border-gray-200 text-gray-700 hover:text-gray-900 hover:bg-gray-50 shrink-0"
              title="Call Client"
            >
              <a href={`tel:${client.phone}`}>
                <Phone className="w-4 h-4 text-blue-600" />
                <span className="hidden sm:inline">Call</span>
              </a>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleWhatsApp}
            className="h-10 px-3 sm:px-4 rounded-2xl text-xs font-bold gap-1.5 border-emerald-200 text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 flex-1 sm:flex-initial cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>WhatsApp</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setInvoiceModalOpen(true)}
            className="h-10 px-3 sm:px-4 rounded-2xl text-xs font-bold gap-1.5 border-gray-200 text-gray-700 hover:text-gray-900 hover:bg-gray-50 flex-1 sm:flex-initial cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#111827] dark:text-white shrink-0" />
            <span>Invoice</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={openEditModal}
            className="h-10 px-3 sm:px-4 rounded-2xl text-xs font-bold gap-1.5 bg-[var(--primary)] hover:opacity-90 text-white shadow-xs flex-1 sm:flex-initial cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5 shrink-0" />
            <span>Edit Details</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-10 w-10 p-0 rounded-2xl border-gray-200 text-gray-600 hover:text-gray-900 shrink-0 flex items-center justify-center cursor-pointer"
              >
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-2xl font-sans text-xs">
              {typeof client.status === 'object' && client.status.name.toLowerCase() !== 'new' && (
                <DropdownMenuItem onClick={handleMoveToNew} className="cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5 mr-2 text-amber-600" />
                  <span>Reset to New</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={handleToggleArchive} className="cursor-pointer">
                <Archive className="w-3.5 h-3.5 mr-2 text-gray-500" />
                <span>{client.isArchived ? 'Restore Client' : 'Archive Client'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleSendBookingSummary} className="cursor-pointer">
                <Share2 className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                <span>Send WhatsApp Summary</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteConfirmOpen(true)}
                className="text-red-600 focus:text-red-700 focus:bg-red-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 mr-2 text-red-600" />
                <span>Delete Client</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* 2. Key Information Cards Grid (Spacious, elegant, uncluttered) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${isDrawer ? '' : 'lg:grid-cols-4'} gap-4 sm:gap-5 animate-fade-up delay-75`}>
        {/* Card 1: Shoot Date & Venue */}
        {/* Card 1: Shoot Date */}
        <div
          onClick={openEditModal}
          className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-transparent hover:border-gray-200 dark:hover:border-neutral-700 flex flex-col justify-between space-y-4 cursor-pointer group transition-all"
          title="Click to edit shoot date & venue"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-1.5">
              {shootDateBadge}
              <span className="p-1.5 rounded-xl bg-gray-50 dark:bg-neutral-800 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                <Edit2 className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Event Date</p>
            <p className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white mt-1 tracking-tight">
              {client.date ? formatDate(client.date) : <span className="text-gray-400 font-normal italic text-base">Date not set</span>}
            </p>
            {client.eventPrograms && client.eventPrograms.length > 0 ? (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {client.eventPrograms.map((ep, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200"
                  >
                    {client.eventPrograms!.length > 1 ? `${formatDate(ep.date)}${ep.program ? ` • ${ep.program}` : ''}` : ep.program || 'Event Scheduled'}
                  </span>
                ))}
              </div>
            ) : client.dates && client.dates.length > 1 ? (
              <p className="text-[11px] font-semibold text-gray-500 mt-1">
                +{client.dates.length - 1} more day{client.dates.length - 1 > 1 ? 's' : ''}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-neutral-400 pt-2 border-t border-gray-100 dark:border-neutral-800 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#111827] dark:text-white shrink-0" />
            <span className="truncate">
              {client.district && <strong className="font-bold text-gray-800 dark:text-neutral-200 mr-1">{client.district}</strong>}
              {client.location || (!client.district ? 'Venue not specified' : '')}
            </span>
          </div>
        </div>

        {/* Card 2: Contact Phone */}
        <div
          onClick={openEditModal}
          className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-transparent hover:border-gray-200 dark:hover:border-neutral-700 flex flex-col justify-between space-y-4 cursor-pointer group transition-all"
          title="Click to edit phone number"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              {client.phone && (
                <>
                  <a
                    href={`tel:${client.phone}`}
                    className="p-1.5 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                    title="Call client"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    className="p-1.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-colors cursor-pointer"
                    title="WhatsApp client"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={openEditModal}
                className="p-1.5 rounded-xl bg-gray-50 dark:bg-neutral-800 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors cursor-pointer"
                title="Edit phone number"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Primary Contact</p>
            <p className="text-xl sm:text-2xl font-extrabold font-mono text-gray-900 dark:text-white mt-1 tracking-tight truncate">
              {client.phone || <span className="text-gray-400 font-normal italic text-base font-sans">No phone saved</span>}
            </p>
          </div>
          <div className="text-xs text-gray-500 pt-2 border-t border-gray-100 dark:border-neutral-800">
            <span>Direct WhatsApp & Call line</span>
          </div>
        </div>

        {/* Card 3: Confirmed Price */}
        <div
          onClick={openEditModal}
          className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-transparent hover:border-gray-200 dark:hover:border-neutral-700 flex flex-col justify-between space-y-4 cursor-pointer group transition-all"
          title="Click to edit agreed shoot rate"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-gray-600 bg-gray-100 dark:bg-neutral-800 px-2.5 py-0.5 rounded-full">
                Package Rate
              </span>
              <span className="p-1.5 rounded-xl bg-gray-50 dark:bg-neutral-800 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                <Edit2 className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Agreed Shoot Rate</p>
            <p className="text-2xl sm:text-3xl font-black font-mono text-gray-900 dark:text-white mt-1 tracking-tight">
              {client.workPrice ? `₹${client.workPrice.toLocaleString('en-IN')}` : '₹0'}
            </p>
          </div>
          <p className="text-xs text-gray-500 pt-2 border-t border-gray-100 dark:border-neutral-800 truncate">
            {client.requirements && client.requirements.length > 0
              ? `${client.requirements.length} deliverables included`
              : 'Standard photoshoot package'}
          </p>
        </div>

        {/* Card 4: Advance & Balance */}
        <div
          onClick={openEditModal}
          className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-transparent hover:border-gray-200 dark:hover:border-neutral-700 flex flex-col justify-between space-y-4 cursor-pointer group transition-all"
          title="Click to edit advance paid & balance"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-1.5">
              {client.paymentStatus === 'fully-paid' ? (
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                  Paid in Full ✅
                </span>
              ) : (
                <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  Balance Due ⏳
                </span>
              )}
              <span className="p-1.5 rounded-xl bg-gray-50 dark:bg-neutral-800 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                <Edit2 className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Remaining Balance</p>
            <p className="text-2xl sm:text-3xl font-black font-mono text-[#111827] dark:text-white mt-1 tracking-tight">
              ₹{balanceDue.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-neutral-800">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Advance Paid:</span>
              <strong className="font-mono text-gray-800 dark:text-neutral-200">₹{(client.advancePaid || 0).toLocaleString('en-IN')}</strong>
            </div>
            <div className="w-full bg-gray-100 dark:bg-neutral-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-[#111827] dark:bg-white h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.round(((client.advancePaid || 0) / (client.workPrice || 1)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Inclusions / Scope Tags (if available) */}
      {client.requirements && client.requirements.length > 0 && (
        <div className="bg-white dark:bg-[#14171d] p-3.5 sm:p-4 rounded-2xl shadow-xs flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mr-1">
            Inclusions:
          </span>
          {client.requirements.map((req, i) => (
            <span
              key={i}
              className="text-xs font-semibold text-gray-700 bg-gray-100 px-3 py-1 rounded-2xl"
            >
              {req}
            </span>
          ))}
        </div>
      )}

      {/* 4. Client Live Portal Quick-Share Pill */}
      <div className="bg-white dark:bg-[#14171d] p-4 rounded-2xl shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-up delay-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center shrink-0">
            <Share2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
              Client Live Portal
            </h4>
            <p className="text-xs text-gray-500">
              Clients can view shoot progress, download gallery links, and review receipts.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyPortalLink}
            className="h-8 px-3 rounded-2xl text-xs font-semibold gap-1.5 border-gray-200 flex-1 sm:flex-initial"
          >
            {portalCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-gray-500" />
                <span>Copy Link</span>
              </>
            )}
          </Button>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 px-3 rounded-2xl text-xs font-semibold gap-1.5 border-gray-200 flex-1 sm:flex-initial"
          >
            <Link href={`/portal/${client._id}`} target="_blank">
              <ExternalLink className="w-3.5 h-3.5 text-gray-500" />
              <span>Preview</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* 5. Clean, Modern Tabs (Zero horizontal scroll, responsive layout) */}
      <Tabs defaultValue="deliverables" className="w-full space-y-4 animate-fade-up delay-150">
        <div className="w-full bg-white dark:bg-[#14171d] p-1.5 rounded-2xl shadow-xs">
          <TabsList className="bg-transparent p-0 grid grid-cols-3 sm:grid-cols-6 gap-1 sm:gap-2 w-full h-auto">
            <TabsTrigger
              value="deliverables"
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 text-[10px] sm:text-xs font-bold rounded-2xl data-[state=active]:bg-[#111827] dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-[#111827] data-[state=active]:shadow-xs transition-all cursor-pointer"
            >
              <Clock className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Milestones</span>
            </TabsTrigger>

            <TabsTrigger
              value="crew"
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 text-[10px] sm:text-xs font-bold rounded-2xl data-[state=active]:bg-[#111827] dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-[#111827] data-[state=active]:shadow-xs transition-all cursor-pointer"
            >
              <Users className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Crew ({client.crew?.length || 0})</span>
            </TabsTrigger>

            <TabsTrigger
              value="payments"
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 text-[10px] sm:text-xs font-bold rounded-2xl data-[state=active]:bg-[#111827] dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-[#111827] data-[state=active]:shadow-xs transition-all cursor-pointer"
            >
              <IndianRupee className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Payments</span>
            </TabsTrigger>

            <TabsTrigger
              value="notes"
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 text-[10px] sm:text-xs font-bold rounded-2xl data-[state=active]:bg-[#111827] dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-[#111827] data-[state=active]:shadow-xs transition-all cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Notes</span>
            </TabsTrigger>

            <TabsTrigger
              value="package"
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 text-[10px] sm:text-xs font-bold rounded-2xl data-[state=active]:bg-[#111827] dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-[#111827] data-[state=active]:shadow-xs transition-all cursor-pointer"
            >
              <BookOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Package</span>
            </TabsTrigger>

            <TabsTrigger
              value="activity"
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-1 text-[10px] sm:text-xs font-bold rounded-2xl data-[state=active]:bg-[#111827] dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-[#111827] data-[state=active]:shadow-xs transition-all cursor-pointer"
            >
              <History className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="truncate">Activity</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Post-Production Deliverables Pipeline */}
        <TabsContent value="deliverables" className="w-full min-w-0 space-y-4">
          <DeliverableTracker
            client={client}
            onUpdate={async (updatedDeliverables) => {
              const res = await fetch(`/api/clients/${client._id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deliverables: updatedDeliverables }),
              });
              if (!res.ok) throw new Error('Update failed');
              const json = await res.json();
              setClient(json.data);
            }}
          />
        </TabsContent>

        {/* Tab 2: Payment Installment Schedule */}
        <TabsContent value="payments" className="w-full min-w-0 space-y-4">
          <PaymentInstallmentsCard
            client={client}
            onUpdate={async (updatedInstallments) => {
              const res = await fetch(`/api/clients/${client._id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ installments: updatedInstallments }),
              });
              if (!res.ok) throw new Error('Update failed');
              const json = await res.json();
              setClient(json.data);
            }}
          />
        </TabsContent>

        {/* Tab 3: Studio Notes & Logs */}
        <TabsContent value="notes" className="w-full min-w-0 space-y-4">
          <div className="bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Add Private Studio Note</h3>
            <form onSubmit={handleAddNote} className="space-y-3">
              <Textarea
                placeholder="Log discussion points, couple song choices, venue contact, or shoot reminders..."
                rows={3}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="font-sans"
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={submittingNote || !newNote.trim()}
                  className="bg-[var(--primary)] hover:opacity-90 text-white font-semibold text-xs rounded-2xl shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  {submittingNote ? 'Saving...' : 'Post Note'}
                </Button>
              </div>
            </form>
          </div>

          <div className="bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Notes Timeline</h3>
            {(!client.notes || client.notes.length === 0) ? (
              <p className="text-xs text-gray-400 py-6 text-center">No notes recorded yet. Add your first note above.</p>
            ) : (
              <div className="space-y-3 pt-1">
                {client.notes
                  .slice()
                  .reverse()
                  .map((note) => (
                    <NoteItem
                      key={note._id}
                      note={note}
                      currentUser={user}
                      onDelete={handleDeleteNote}
                    />
                  ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 4: Package Deliverables & PDF Conversion */}
        <TabsContent value="package" className="w-full min-w-0 space-y-4">
          <div className="bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-neutral-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Package Scope & Deliverables</h3>
                <p className="text-xs text-gray-500">Agreed camera crew, coverage hours, teasers, and deliverables.</p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={clientPdfInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={handleClientPdfUpload}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={extractingPdfClient}
                  onClick={() => clientPdfInputRef.current?.click()}
                  className="text-xs font-semibold rounded-2xl gap-1.5 cursor-pointer border-gray-200"
                >
                  {extractingPdfClient ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Extracting PDF...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 text-gray-500" />
                      <span>Extract PDF Quote</span>
                    </>
                  )}
                </Button>

                {!editingPackage && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setEditingPackage(true)}
                    className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl"
                  >
                    <Edit2 className="w-3.5 h-3.5 mr-1" />
                    <span>Edit Scope</span>
                  </Button>
                )}
              </div>
            </div>

            {editingPackage ? (
              <div className="space-y-3 pt-2">
                <Textarea
                  rows={8}
                  value={packageInput}
                  onChange={(e) => setPackageInput(e.target.value)}
                  placeholder="e.g. Traditional & Candid Photography, 2 Cinematographers, 1 Drone Pilot, 4K Wedding Teaser (60s), Extended Film (30min), Luxury Album 40 sheets..."
                  className="font-mono leading-relaxed"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingPackage(false);
                      setPackageInput(client.packageDetails || '');
                    }}
                    className="text-xs rounded-2xl"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingPackage}
                    onClick={handleSavePackage}
                    className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl"
                  >
                    {savingPackage ? 'Saving...' : 'Save Scope'}
                  </Button>
                </div>
              </div>
            ) : client.packageDetails ? (
              <div className="p-4 bg-gray-50 dark:bg-neutral-800 rounded-2xl whitespace-pre-wrap text-xs sm:text-sm text-gray-700 dark:text-neutral-200 font-mono leading-relaxed">
                {client.packageDetails}
              </div>
            ) : (
              <div className="text-center py-8 space-y-2">
                <Package className="w-8 h-8 mx-auto text-gray-300" />
                <p className="text-xs text-gray-500">No package scope recorded yet for this client.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingPackage(true)}
                  className="text-xs font-semibold rounded-2xl"
                >
                  + Add Package Scope
                </Button>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 5: Activity & Status History */}
        <TabsContent value="activity" className="w-full min-w-0 space-y-4">
          <div className="bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Stage History & Changes</h3>
            {(!client.statusHistory || client.statusHistory.length === 0) ? (
              <p className="text-xs text-gray-400 py-3">No status changes recorded yet.</p>
            ) : (
              <div className="relative pl-6 space-y-4 border-l-2 border-gray-100 dark:border-neutral-800">
                {client.statusHistory
                  .slice()
                  .reverse()
                  .map((sh, idx) => (
                    <div key={idx} className="relative">
                      <div className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full bg-[#111827] dark:bg-white border-2 border-white dark:border-neutral-900 ring-2 ring-gray-100 dark:ring-neutral-800" />
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        Status changed to{' '}
                        <span className="font-bold text-[#111827] dark:text-white">{sh.statusName}</span>
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {formatDateTime(sh.changedAt)} ({timeAgo(sh.changedAt)})
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Client Activity Log</h3>
            {activities.length === 0 ? (
              <p className="text-xs text-gray-400 py-3">No activity logged yet.</p>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-neutral-800">
                {activities.map((act) => (
                  <div key={act._id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-gray-800 dark:text-neutral-200 font-medium break-words">{act.description}</p>
                      <span className="text-xs text-gray-400 capitalize">{act.action}</span>
                    </div>
                    <span className="text-xs text-gray-400 whitespace-nowrap shrink-0">
                      {timeAgo(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 2: Crew & Production Assignment with Conflict Checking */}
        <TabsContent value="crew" className="w-full min-w-0 space-y-4">
          <CrewAssignmentCard
            client={client}
            onUpdate={fetchClientData}
          />
        </TabsContent>
      </Tabs>

      {/* Comprehensive Edit Client Details Modal */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-2xl rounded-2xl font-sans p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-gray-900">
              Edit Lead Details
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Update client contact information, event date, venue, and confirmed pricing.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAllDetails} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">Client / Couple Name</label>
                <Input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Rahul & Sneha"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">Primary Phone</label>
                <Input
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Phone number..."
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200">
                  Event Date &amp; Program <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setEventProgramsInput((prev) => [...prev, { date: '', program: '' }])
                  }
                  className="text-[11px] font-semibold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Day</span>
                </button>
              </div>
              <div className="space-y-2">
                {eventProgramsInput.map((ep, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center"
                  >
                    <DatePicker
                      value={ep.date}
                      onChange={(val) =>
                        setEventProgramsInput((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, date: val } : item))
                        )
                      }
                      placeholder="Pick event date"
                    />
                    <Input
                      value={ep.program}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEventProgramsInput((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, program: val } : item))
                        );
                      }}
                      placeholder="Program (e.g. Wedding, Haldi)"
                    />
                    {eventProgramsInput.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEventProgramsInput((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="h-9 w-9 rounded-[8px] border border-gray-200 dark:border-neutral-700 text-gray-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                        title="Remove day"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">District (Kerala)</label>
                <Select value={districtInput} onValueChange={setDistrictInput}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select District" />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl max-h-48">
                    {ALL_DISTRICT_OPTIONS.map((d) => (
                      <SelectItem key={d.value} value={d.value} className="text-xs">
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">Venue / Location</label>
                <Input
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="e.g. Lulu Grand Hall"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">Confirmed Price (₹)</label>
                <Input
                  type="number"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="0"
                  className="font-mono font-bold"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-800 dark:text-neutral-200 block">Advance Paid (₹)</label>
                <Input
                  type="number"
                  value={advanceInput}
                  onChange={(e) => setAdvanceInput(e.target.value)}
                  placeholder="0"
                  className="font-mono"
                />
              </div>
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditModalOpen(false)}
                className="text-xs rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={savingEdit}
                className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Modal */}
      {client && (
        <WhatsAppModal
          open={whatsAppModalOpen}
          onOpenChange={setWhatsAppModalOpen}
          client={{
            name: client.name,
            phone: client.phone,
            date: client.date,
            status: client.status,
          }}
        />
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Client Profile"
        description="Are you sure you want to delete this client? All notes, deliverable milestones, and payment records for this client will be permanently removed. This action cannot be undone."
        confirmLabel="Delete Client"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleDeleteClient}
      />

      {/* Official Tax Invoice & Payment Receipt Modal */}
      {client && (
        <InvoiceModal
          open={invoiceModalOpen}
          onOpenChange={setInvoiceModalOpen}
          client={client}
        />
      )}
    </div>
  );
}
