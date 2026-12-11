'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Phone,
  Mail,
  Calendar,
  MapPin,
  Copy,
  MessageCircle,
  Trash2,
  Send,
  Loader2,
  Check,
  Edit2,
  Receipt,
  ExternalLink,
  Share2,
  Users,
  Plus,
  Upload,
  CalendarClock,
} from 'lucide-react';
import {
  Client,
  Status,
  PaymentInstallment,
  DeliverableMilestone,
  createDefaultInstallments,
  DEFAULT_DELIVERABLE_MILESTONES,
} from '@/types';
import { Button } from '@/components/ui/button';
import { StatusBadge } from './StatusBadge';
import { InvoiceModal } from './InvoiceModal';
import { WhatsAppModal } from './WhatsAppModal';
import { DeleteClientModal } from './DeleteClientModal';
import { formatDate, timeAgo } from '@/lib/utils';
import { formatFollowUpDateTime } from '@/lib/followUp';
import { ALL_DISTRICT_OPTIONS } from '@/lib/geoTracking';
import { notifyDataMutated } from '@/lib/events';
import { toast } from 'sonner';

interface ClientSidebarDrawerProps {
  clientId: string | null;
  statuses: Status[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated?: (updated: Client) => void;
  onDeleted?: (deletedId: string) => void;
}

type SimpleTab = 'details' | 'deliverables' | 'payments' | 'notes';

interface TeamOption {
  userId: string;
  name: string;
  role?: string;
  phone?: string;
}

export function ClientSidebarDrawer({
  clientId,
  statuses,
  open,
  onOpenChange,
  onUpdated,
  onDeleted,
}: ClientSidebarDrawerProps) {
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<SimpleTab>('details');
  const [mounted, setMounted] = useState(false);

  // Simple inline edit state
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    date: '',
    district: '',
    location: '',
    workPrice: '',
    advancePaid: '',
    packageDetails: '',
    followUpDate: '',
    followUpReason: '',
  });

  // Quick Follow-up state
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpReason, setFollowUpReason] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  // Notes
  const [noteInput, setNoteInput] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  // Deliverables
  const [newDeliverable, setNewDeliverable] = useState('');
  const [savingDeliverables, setSavingDeliverables] = useState(false);
  const [editingDelId, setEditingDelId] = useState<string | null>(null);
  const [editingDelTitle, setEditingDelTitle] = useState('');

  // Crew
  const [teamOptions, setTeamOptions] = useState<TeamOption[]>([]);
  const [customCrewList, setCustomCrewList] = useState<string[]>([]);
  const [crewSelection, setCrewSelection] = useState('');
  const [crewName, setCrewName] = useState('');
  const [crewUserId, setCrewUserId] = useState('');
  const [crewRole, setCrewRole] = useState('Photographer');
  const [assigningCrew, setAssigningCrew] = useState(false);

  // Modals
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [whatsAppOpen, setWhatsAppOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem('crm_custom_crew_members');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCustomCrewList(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const syncForm = (data: Client | null) => {
    const combinedFollowUp = data?.followUpDate
      ? data.followUpDate.includes('T')
        ? data.followUpDate.slice(0, 16)
        : `${data.followUpDate}T${data.followUpTime || '09:00'}`
      : '';
    setForm({
      name: data?.name || '',
      phone: data?.phone || '',
      email: data?.email || '',
      date: data?.date || '',
      district: data?.district || '',
      location: data?.location || '',
      workPrice: data?.workPrice ? String(data.workPrice) : '',
      advancePaid: data?.advancePaid ? String(data.advancePaid) : '',
      packageDetails: data?.packageDetails || '',
      followUpDate: combinedFollowUp,
      followUpReason: data?.followUpReason || '',
    });
    setFollowUpDate(combinedFollowUp);
    setFollowUpReason(data?.followUpReason || '');
  };

  const fetchDetails = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const [clientRes, crewRes] = await Promise.all([
        fetch(`/api/clients/${id}`),
        fetch(`/api/clients/${id}/crew`),
      ]);
      if (clientRes.ok) {
        const json = await clientRes.json();
        const data: Client | null = json.data || null;
        setClient(data);
        syncForm(data);
      }
      if (crewRes.ok) {
        const crewJson = await crewRes.json();
        setTeamOptions(crewJson.data?.teamAvailability || []);
      }
    } catch {
      toast.error('Failed to load lead details');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && clientId) {
      setActiveTab('details');
      setEditing(false);
      fetchDetails(clientId);
    } else if (!open) {
      setClient(null);
      setEditing(false);
      setNoteInput('');
    }
  }, [open, clientId, fetchDetails]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  if (!open || !clientId || !mounted) return null;

  const handleStatusChange = async (newStatus: Status) => {
    if (!client) return;
    const prev = client;
    const optimistic: Client = { ...client, status: newStatus };
    setClient(optimistic);
    onUpdated?.(optimistic);

    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statusId: newStatus._id }),
      });
      if (!res.ok) throw new Error('Failed to update');
      const json = await res.json();
      const updated = json.data || optimistic;
      setClient(updated);
      onUpdated?.(updated);
      toast.success(`Moved to ${newStatus.name}`);
    } catch {
      setClient(prev);
      onUpdated?.(prev);
      toast.error('Could not update status');
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setSaving(true);
    const workPrice = parseFloat(form.workPrice) || 0;
    const advancePaid = parseFloat(form.advancePaid) || 0;
    let paymentStatus: Client['paymentStatus'] = 'unpaid';
    if (workPrice > 0 && advancePaid >= workPrice) paymentStatus = 'fully-paid';
    else if (advancePaid > 0) paymentStatus = 'advance-received';

    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          date: form.date,
          district: form.district,
          location: form.location.trim(),
          workPrice,
          advancePaid,
          paymentStatus,
          packageDetails: form.packageDetails.trim(),
          followUpDate: form.followUpDate,
          followUpTime: '',
          followUpReason: form.followUpReason.trim(),
        }),
      });
      if (!res.ok) throw new Error('Failed to save');
      const json = await res.json();
      const updated = json.data;
      setClient(updated);
      syncForm(updated);
      setEditing(false);
      onUpdated?.(updated);
      notifyDataMutated();
      toast.success('Lead updated');
    } catch {
      toast.error('Could not save changes');
    } finally {
      setSaving(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Please upload a valid PDF file');
      return;
    }
    setExtractingPdf(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/pdf-extract', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to extract text from PDF');
      }
      const extracted = data.text || '';
      setForm((f) => ({
        ...f,
        packageDetails: f.packageDetails ? `${f.packageDetails}\n\n${extracted}` : extracted,
      }));
      toast.success(`Converted ${file.name} to package details`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error extracting PDF text');
    } finally {
      setExtractingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setSavingFollowUp(true);
    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpDate: followUpDate.trim(),
          followUpTime: '',
          followUpReason: followUpReason.trim(),
        }),
      });
      if (!res.ok) throw new Error('Failed to save follow-up');
      const json = await res.json();
      setClient(json.data);
      syncForm(json.data);
      onUpdated?.(json.data);
      notifyDataMutated();
      toast.success('Follow-up saved');
    } catch {
      toast.error('Could not save follow-up');
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleToggleInstallmentPaid = async (instId: string) => {
    if (!client) return;
    const list: PaymentInstallment[] =
      client.installments && client.installments.length > 0
        ? client.installments
        : createDefaultInstallments(client.workPrice || 0, client.advancePaid || 0);

    const updatedList = list.map((item) =>
      item.id === instId
        ? {
            ...item,
            status: (item.status === 'paid' ? 'pending' : 'paid') as 'paid' | 'pending',
            paidAt: item.status === 'paid' ? undefined : new Date().toISOString(),
          }
        : item
    );

    const totalPaid = updatedList
      .filter((i) => i.status === 'paid')
      .reduce((sum, i) => sum + (i.amount || 0), 0);

    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          installments: updatedList,
          advancePaid: totalPaid,
          paymentStatus:
            (client.workPrice || 0) > 0 && totalPaid >= (client.workPrice || 0)
              ? 'fully-paid'
              : totalPaid > 0
              ? 'advance-received'
              : 'unpaid',
        }),
      });
      if (!res.ok) throw new Error('Failed to update payment');
      const json = await res.json();
      setClient(json.data);
      syncForm(json.data);
      onUpdated?.(json.data);
      toast.success('Payment updated');
    } catch {
      toast.error('Could not update payment');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !noteInput.trim()) return;
    setAddingNote(true);
    try {
      const res = await fetch(`/api/clients/${client._id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: noteInput.trim() }),
      });
      if (!res.ok) throw new Error('Failed to add note');
      setNoteInput('');
      toast.success('Note added');
      fetchDetails(client._id);
    } catch {
      toast.error('Could not add note');
    } finally {
      setAddingNote(false);
    }
  };

  const handleCycleDeliverable = async (delId: string) => {
    if (!client) return;
    const baseList: DeliverableMilestone[] =
      client.deliverables && client.deliverables.length > 0
        ? client.deliverables
        : DEFAULT_DELIVERABLE_MILESTONES;

    const nextStatus = (s: DeliverableMilestone['status']): DeliverableMilestone['status'] =>
      s === 'pending' ? 'in-progress' : s === 'in-progress' ? 'completed' : 'pending';

    const updated = baseList.map((d) =>
      d.id === delId ? { ...d, status: nextStatus(d.status) } : d
    );

    setSavingDeliverables(true);
    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverables: updated }),
      });
      if (!res.ok) throw new Error('Failed to update deliverable');
      const json = await res.json();
      setClient(json.data);
      onUpdated?.(json.data);
    } catch {
      toast.error('Could not update deliverable');
    } finally {
      setSavingDeliverables(false);
    }
  };

  const handleAddDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !newDeliverable.trim()) return;
    const baseList: DeliverableMilestone[] =
      client.deliverables && client.deliverables.length > 0
        ? client.deliverables
        : DEFAULT_DELIVERABLE_MILESTONES;

    const updated: DeliverableMilestone[] = [
      ...baseList,
      {
        id: `del-${Date.now()}`,
        title: newDeliverable.trim(),
        targetDays: 14,
        status: 'pending',
      },
    ];

    setSavingDeliverables(true);
    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverables: updated }),
      });
      if (!res.ok) throw new Error('Failed to add deliverable');
      const json = await res.json();
      setClient(json.data);
      setNewDeliverable('');
      onUpdated?.(json.data);
      toast.success('Deliverable added');
    } catch {
      toast.error('Could not add deliverable');
    } finally {
      setSavingDeliverables(false);
    }
  };

  const handleSaveDeliverableEdit = async (delId: string) => {
    if (!client || !editingDelTitle.trim()) return;
    const baseList: DeliverableMilestone[] =
      client.deliverables && client.deliverables.length > 0
        ? client.deliverables
        : DEFAULT_DELIVERABLE_MILESTONES;

    const updated = baseList.map((d) =>
      d.id === delId ? { ...d, title: editingDelTitle.trim() } : d
    );

    setSavingDeliverables(true);
    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverables: updated }),
      });
      if (!res.ok) throw new Error('Failed to edit deliverable');
      const json = await res.json();
      setClient(json.data);
      setEditingDelId(null);
      setEditingDelTitle('');
      onUpdated?.(json.data);
      toast.success('Deliverable updated');
    } catch {
      toast.error('Could not update deliverable');
    } finally {
      setSavingDeliverables(false);
    }
  };

  const handleDeleteDeliverable = async (delId: string) => {
    if (!client) return;
    const baseList: DeliverableMilestone[] =
      client.deliverables && client.deliverables.length > 0
        ? client.deliverables
        : DEFAULT_DELIVERABLE_MILESTONES;

    const updated = baseList.filter((d) => d.id !== delId);

    setSavingDeliverables(true);
    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliverables: updated }),
      });
      if (!res.ok) throw new Error('Failed to delete deliverable');
      const json = await res.json();
      setClient(json.data);
      onUpdated?.(json.data);
      toast.success('Deliverable deleted');
    } catch {
      toast.error('Could not delete deliverable');
    } finally {
      setSavingDeliverables(false);
    }
  };

  const handleAssignCrew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !crewName.trim()) return;
    setAssigningCrew(true);
    try {
      const trimmedName = crewName.trim();
      const res = await fetch(`/api/clients/${client._id}/crew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: crewUserId || undefined,
          name: trimmedName,
          role: crewRole.trim() || 'Photographer',
          assignedDate: client.date || undefined,
          forceAssign: true,
        }),
      });
      if (!res.ok) throw new Error('Failed to assign crew');
      if (!crewUserId && !customCrewList.some((c) => c.toLowerCase() === trimmedName.toLowerCase())) {
        const nextCustom = [...customCrewList, trimmedName];
        setCustomCrewList(nextCustom);
        try {
          localStorage.setItem('crm_custom_crew_members', JSON.stringify(nextCustom));
        } catch {
          // ignore
        }
      }
      setCrewName('');
      setCrewUserId('');
      setCrewSelection('');
      toast.success('Crew member assigned');
      fetchDetails(client._id);
      onUpdated?.(client);
    } catch {
      toast.error('Could not assign crew member');
    } finally {
      setAssigningCrew(false);
    }
  };

  const handleRemoveCrew = async (crewId?: string) => {
    if (!client || !crewId) return;
    try {
      const res = await fetch(`/api/clients/${client._id}/crew?crewId=${crewId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove crew');
      toast.success('Crew member removed');
      fetchDetails(client._id);
      onUpdated?.(client);
    } catch {
      toast.error('Could not remove crew member');
    }
  };

  const workPrice = client?.workPrice || 0;
  const advancePaid = client?.advancePaid || 0;
  const balanceDue = Math.max(0, workPrice - advancePaid);
  const installments: PaymentInstallment[] = client
    ? client.installments && client.installments.length > 0
      ? client.installments
      : workPrice > 0
      ? createDefaultInstallments(workPrice, advancePaid)
      : []
    : [];
  const deliverables: DeliverableMilestone[] = client
    ? client.deliverables && client.deliverables.length > 0
      ? client.deliverables
      : DEFAULT_DELIVERABLE_MILESTONES
    : [];

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-50 flex justify-end h-[100dvh] w-screen font-sans">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-xs animate-backdrop-in"
            onClick={() => onOpenChange(false)}
          />

          {/* Right Sidebar */}
          <aside className="relative z-10 w-full max-w-[460px] bg-white dark:bg-[#14171d] h-[100dvh] shadow-2xl flex flex-col overflow-hidden animate-drawer-in">
            {/* Header */}
            <div className="px-5 pt-4 pb-3 border-b border-gray-100 dark:border-neutral-800 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {client?.clientId && (
                    <span className="text-xs font-bold text-gray-400 shrink-0">
                      {client.clientId}
                    </span>
                  )}
                  {client && (
                    <StatusBadge
                      status={client.status}
                      size="sm"
                      variant="tag"
                      statuses={statuses}
                      onStatusChange={handleStatusChange}
                    />
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {client && (
                    <a
                      href={`/portal/${client._id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-2.5 inline-flex items-center gap-1 rounded-[10px] text-xs font-bold text-gray-700 dark:text-neutral-200 bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200/70 dark:hover:bg-neutral-700 transition-colors"
                      title="Open client portal"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Portal</span>
                    </a>
                  )}
                  {client?.phone && (
                    <button
                      type="button"
                      onClick={() => setWhatsAppOpen(true)}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[10px] text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                      title="Send WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  )}
                  {client && (
                    <button
                      type="button"
                      onClick={() => setDeleteOpen(true)}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[10px] text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      title="Delete lead"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="h-8 w-8 inline-flex items-center justify-center rounded-[10px] text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-extrabold text-gray-900 dark:text-white truncate">
                  {loading && !client ? 'Loading...' : client?.name || client?.phone || 'Unnamed Lead'}
                </h2>
                {client?.phone && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(client.phone || '');
                      toast.success('Phone copied');
                    }}
                    className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{client.phone}</span>
                    <Copy className="w-3 h-3 text-gray-400" />
                  </button>
                )}
              </div>

              {/* 4 Simple Tabs */}
              <div className="flex items-center gap-1 pt-0.5 overflow-x-auto no-scrollbar">
                {([
                  { id: 'details', label: 'Details' },
                  { id: 'deliverables', label: 'Deliverables' },
                  { id: 'payments', label: 'Payments' },
                  { id: 'notes', label: `Notes (${client?.notes?.length || 0})` },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-[#111827] text-white dark:bg-white dark:text-[#111827]'
                        : 'text-gray-500 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div key={activeTab} className="flex-1 overflow-y-auto overflow-x-hidden p-5 space-y-4 modal-scroll animate-fade-up">
              {loading && !client ? (
                <div className="py-20 flex flex-col items-center justify-center gap-2 text-xs text-gray-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Loading lead...</span>
                </div>
              ) : !client ? (
                <div className="py-20 text-center text-xs text-gray-400">Lead not found.</div>
              ) : activeTab === 'details' ? (
                editing ? (
                  <form onSubmit={handleSaveDetails} className="space-y-3">
                    <div>
                      <label className="text-[11px] font-bold text-gray-500 block mb-1">Name</label>
                      <input
                        type="text"
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 block mb-1">Phone</label>
                        <input
                          type="text"
                          value={form.phone}
                          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                          className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-gray-500">Event Date</label>
                          {form.date && (
                            <span className="text-[10px] font-bold text-gray-700 dark:text-neutral-300">
                              {formatDate(form.date)}
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          value={form.date}
                          onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                          className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 block mb-1">District</label>
                        <select
                          value={form.district}
                          onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                          className="w-full h-9 px-2.5 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                        >
                          <option value="">Select district</option>
                          {ALL_DISTRICT_OPTIONS.map((d) => (
                            <option key={d.value} value={d.value}>{d.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 block mb-1">City / Venue</label>
                        <input
                          type="text"
                          value={form.location}
                          onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                          placeholder="Enter city or venue"
                          className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 block mb-1">Total Price (₹)</label>
                        <input
                          type="number"
                          value={form.workPrice}
                          onChange={(e) => setForm((f) => ({ ...f, workPrice: e.target.value }))}
                          className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-gray-500 block mb-1">Advance Paid (₹)</label>
                        <input
                          type="number"
                          value={form.advancePaid}
                          onChange={(e) => setForm((f) => ({ ...f, advancePaid: e.target.value }))}
                          className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-gray-500">Follow Up Date &amp; Time</label>
                        {form.followUpDate && (
                          <span className="text-[10px] font-bold text-gray-700 dark:text-neutral-300">
                            {formatFollowUpDateTime(form.followUpDate)}
                          </span>
                        )}
                      </div>
                      <input
                        type="datetime-local"
                        value={form.followUpDate}
                        onChange={(e) => setForm((f) => ({ ...f, followUpDate: e.target.value }))}
                        className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-gray-500 block mb-1">Follow Up Reason</label>
                      <input
                        type="text"
                        value={form.followUpReason}
                        onChange={(e) => setForm((f) => ({ ...f, followUpReason: e.target.value }))}
                        placeholder="Reason for follow-up..."
                        className="w-full h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-gray-500">Package Details</label>
                        <input
                          ref={pdfInputRef}
                          type="file"
                          accept="application/pdf"
                          onChange={handlePdfUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={extractingPdf}
                          onClick={() => pdfInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200/80 text-[11px] font-bold text-gray-700 dark:text-neutral-200 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{extractingPdf ? 'Converting PDF...' : 'Upload PDF'}</span>
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        value={form.packageDetails}
                        onChange={(e) => setForm((f) => ({ ...f, packageDetails: e.target.value }))}
                        placeholder="Paste or upload a PDF to convert text into package details..."
                        className="w-full p-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none resize-none"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          syncForm(client);
                          setEditing(false);
                        }}
                        className="h-8 px-3 rounded-[8px] text-xs cursor-pointer"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={saving}
                        className="h-8 px-4 rounded-[8px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold cursor-pointer"
                      >
                        {saving ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    {/* Quick Summary Numbers */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-[10px] bg-gray-50 dark:bg-neutral-800/50">
                        <span className="text-[10px] font-bold uppercase text-gray-400">Total</span>
                        <p className="text-sm font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5">
                          ₹{workPrice.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="p-3 rounded-[10px] bg-emerald-50/70 dark:bg-emerald-950/30">
                        <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Paid</span>
                        <p className="text-sm font-extrabold tabular-nums text-emerald-800 dark:text-emerald-300 mt-0.5">
                          ₹{advancePaid.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="p-3 rounded-[10px] bg-amber-50/70 dark:bg-amber-950/30">
                        <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Balance</span>
                        <p className="text-sm font-extrabold tabular-nums text-amber-900 dark:text-amber-300 mt-0.5">
                          ₹{balanceDue.toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>

                    {/* Event & Contact Info */}
                    <div className="p-4 rounded-[10px] bg-gray-50/80 dark:bg-neutral-800/40 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          Lead Information
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditing(true)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-gray-700 dark:text-neutral-200 hover:underline cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5 text-gray-700 dark:text-neutral-200">
                        <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{client.date ? formatDate(client.date) : 'No event date'}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <div className="p-2.5 rounded-[8px] bg-white dark:bg-[#14171d] space-y-0.5">
                          <span className="text-[10px] font-bold uppercase text-gray-400 block">District</span>
                          <span className="text-xs font-semibold text-gray-800 dark:text-neutral-200 truncate block">
                            {client.district || 'Not set'}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-[8px] bg-white dark:bg-[#14171d] space-y-0.5">
                          <span className="text-[10px] font-bold uppercase text-gray-400 block">City / Venue</span>
                          <span className="text-xs font-semibold text-gray-800 dark:text-neutral-200 truncate block">
                            {client.location || 'Not set'}
                          </span>
                        </div>
                      </div>

                      {client.email && (
                        <div className="flex items-center gap-2.5 text-gray-700 dark:text-neutral-200">
                          <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span className="truncate">{client.email}</span>
                        </div>
                      )}
                    </div>

                    {/* Requirements */}
                    {client.requirements && client.requirements.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          Services
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {client.requirements.map((req, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-[8px] bg-gray-100 dark:bg-neutral-800 text-xs font-semibold text-gray-700 dark:text-neutral-200"
                            >
                              {req}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Package Scope */}
                    {client.packageDetails && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          Package Details
                        </span>
                        <p className="text-xs text-gray-600 dark:text-neutral-300 leading-relaxed bg-gray-50/80 dark:bg-neutral-800/40 p-3.5 rounded-[10px] whitespace-pre-wrap">
                          {client.packageDetails}
                        </p>
                      </div>
                    )}

                    {/* Follow-up Schedule & Reason */}
                    <form
                      onSubmit={handleSaveFollowUp}
                      className="p-4 rounded-[10px] bg-gray-50/80 dark:bg-neutral-800/40 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                          <CalendarClock className="w-3.5 h-3.5" />
                          <span>Follow Up</span>
                        </span>
                        {followUpDate && (
                          <span className="text-[11px] font-bold text-gray-700 dark:text-neutral-200">
                            {formatFollowUpDateTime(followUpDate)}
                          </span>
                        )}
                      </div>
                      <input
                        type="datetime-local"
                        value={followUpDate}
                        onChange={(e) => setFollowUpDate(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#14171d] text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={followUpReason}
                        onChange={(e) => setFollowUpReason(e.target.value)}
                        placeholder="Reason (e.g. Send quote)"
                        className="w-full h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#14171d] text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={savingFollowUp}
                        className="w-full h-8 rounded-[8px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold cursor-pointer"
                      >
                        {savingFollowUp ? 'Saving...' : 'Save Follow Up'}
                      </Button>
                    </form>

                    {/* Assign Crew Member */}
                    <div className="p-4 rounded-[10px] bg-gray-50/80 dark:bg-neutral-800/40 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          <span>Crew Members ({client.crew?.length || 0})</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const url = `${window.location.origin}/portal/${client._id}`;
                              navigator.clipboard?.writeText(url);
                              toast.success('Portal link copied');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                          >
                            <Share2 className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                          <a
                            href={`/portal/${client._id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] bg-white dark:bg-[#14171d] text-[11px] font-bold text-gray-800 dark:text-white hover:opacity-80"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Client Portal</span>
                          </a>
                        </div>
                      </div>

                      {client.crew && client.crew.length > 0 && (
                        <div className="space-y-1.5">
                          {client.crew.map((m, idx) => (
                            <div
                              key={m._id || idx}
                              className="px-3 py-2 rounded-[8px] bg-white dark:bg-[#14171d] flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-gray-900 dark:text-white">{m.name}</span>
                                <span className="text-gray-400 ml-1.5">• {m.role}</span>
                              </div>
                              {m._id && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCrew(m._id)}
                                  className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                                  title="Remove crew"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <form onSubmit={handleAssignCrew} className="space-y-2 pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={crewSelection}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCrewSelection(val);
                              if (val === '__new_custom__') {
                                setCrewUserId('');
                                setCrewName('');
                              } else if (val.startsWith('custom:')) {
                                setCrewUserId('');
                                setCrewName(val.replace('custom:', ''));
                              } else {
                                const found = teamOptions.find((t) => t.userId === val);
                                setCrewUserId(val);
                                setCrewName(found?.name || '');
                              }
                            }}
                            className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#14171d] text-xs text-gray-800 dark:text-white border-0 focus:outline-none"
                          >
                            <option value="">Select crew member</option>
                            {teamOptions.length > 0 && (
                              <optgroup label="Team Members">
                                {teamOptions.map((t) => (
                                  <option key={t.userId} value={t.userId}>{t.name}</option>
                                ))}
                              </optgroup>
                            )}
                            {customCrewList.length > 0 && (
                              <optgroup label="Custom Crew">
                                {customCrewList.map((name) => (
                                  <option key={name} value={`custom:${name}`}>{name}</option>
                                ))}
                              </optgroup>
                            )}
                            <option value="__new_custom__">+ Add Custom Crew</option>
                          </select>

                          <select
                            value={crewRole}
                            onChange={(e) => setCrewRole(e.target.value)}
                            className="h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#14171d] text-xs text-gray-800 dark:text-white border-0 focus:outline-none"
                          >
                            <option value="Photographer">Photographer</option>
                            <option value="Videographer">Videographer</option>
                            <option value="Drone Pilot">Drone Pilot</option>
                            <option value="Editor">Editor</option>
                            <option value="Assistant">Assistant</option>
                          </select>
                        </div>

                        {crewSelection === '__new_custom__' && (
                          <input
                            type="text"
                            value={crewName}
                            onChange={(e) => setCrewName(e.target.value)}
                            placeholder="Enter custom crew member name..."
                            className="w-full h-8 px-2.5 rounded-[8px] bg-white dark:bg-[#14171d] text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                          />
                        )}

                        <Button
                          type="submit"
                          size="sm"
                          disabled={assigningCrew || !crewName.trim()}
                          className="w-full h-8 rounded-[8px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{assigningCrew ? 'Assigning...' : 'Assign Crew'}</span>
                        </Button>
                      </form>
                    </div>
                  </div>
                )
              ) : activeTab === 'deliverables' ? (
                <div className="space-y-4">
                  <form onSubmit={handleAddDeliverable} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newDeliverable}
                      onChange={(e) => setNewDeliverable(e.target.value)}
                      placeholder="Add deliverable item..."
                      className="flex-1 h-9 px-3 rounded-[8px] bg-gray-50 dark:bg-neutral-800 text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={savingDeliverables || !newDeliverable.trim()}
                      className="h-9 px-3 rounded-[8px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </Button>
                  </form>

                  <div className="space-y-2">
                    {deliverables.map((del) => {
                      const statusLabel =
                        del.status === 'completed'
                          ? 'Completed'
                          : del.status === 'in-progress'
                          ? 'In Progress'
                          : 'Pending';
                      const statusClass =
                        del.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : del.status === 'in-progress'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                          : 'bg-gray-200/80 text-gray-700 dark:bg-neutral-700 dark:text-neutral-200';

                      const isEditingDel = editingDelId === del.id;

                      return (
                        <div
                          key={del.id}
                          className="p-3 rounded-[10px] bg-gray-50/80 dark:bg-neutral-800/40 flex items-center justify-between gap-2"
                        >
                          {isEditingDel ? (
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                              <input
                                type="text"
                                value={editingDelTitle}
                                onChange={(e) => setEditingDelTitle(e.target.value)}
                                className="flex-1 h-7 px-2 rounded-[6px] bg-white dark:bg-[#14171d] text-xs text-gray-900 dark:text-white border-0 focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                disabled={savingDeliverables}
                                onClick={() => handleSaveDeliverableEdit(del.id)}
                                className="p-1.5 rounded-[6px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] cursor-pointer"
                                title="Save"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDelId(null);
                                  setEditingDelTitle('');
                                }}
                                className="p-1.5 rounded-[6px] text-gray-400 hover:text-gray-700 cursor-pointer"
                                title="Cancel"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <p className="text-xs font-bold text-gray-900 dark:text-white min-w-0 truncate flex-1">
                                {del.title}
                              </p>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={savingDeliverables}
                                  onClick={() => handleCycleDeliverable(del.id)}
                                  className={`h-7 px-2.5 rounded-[8px] text-[11px] font-bold cursor-pointer transition-colors ${statusClass}`}
                                  title="Click to change status"
                                >
                                  {statusLabel}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDelId(del.id);
                                    setEditingDelTitle(del.title);
                                  }}
                                  className="p-1.5 rounded-[6px] text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                                  title="Edit deliverable"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={savingDeliverables}
                                  onClick={() => handleDeleteDeliverable(del.id)}
                                  className="p-1.5 rounded-[6px] text-gray-400 hover:text-red-600 cursor-pointer"
                                  title="Delete deliverable"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : activeTab === 'payments' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-[10px] bg-gray-50 dark:bg-neutral-800/50">
                      <span className="text-[10px] font-bold uppercase text-gray-400">Total</span>
                      <p className="text-sm font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5">
                        ₹{workPrice.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="p-3 rounded-[10px] bg-emerald-50/70 dark:bg-emerald-950/30">
                      <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Paid</span>
                      <p className="text-sm font-extrabold tabular-nums text-emerald-800 dark:text-emerald-300 mt-0.5">
                        ₹{advancePaid.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="p-3 rounded-[10px] bg-amber-50/70 dark:bg-amber-950/30">
                      <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Due</span>
                      <p className="text-sm font-extrabold tabular-nums text-amber-900 dark:text-amber-300 mt-0.5">
                        ₹{balanceDue.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {installments.length === 0 ? (
                    <p className="text-center py-8 text-xs text-gray-400">
                      Add a total price in Details to track payment milestones.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {installments.map((inst) => {
                        const isPaid = inst.status === 'paid';
                        return (
                          <div
                            key={inst.id}
                            className="p-3 rounded-[10px] bg-gray-50/80 dark:bg-neutral-800/40 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                                {inst.name}
                              </p>
                              <p className="text-[11px] font-extrabold tabular-nums text-gray-600 dark:text-neutral-300 mt-0.5">
                                ₹{inst.amount.toLocaleString('en-IN')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleInstallmentPaid(inst.id)}
                              className={`h-8 px-3 rounded-[8px] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                                isPaid
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-[#111827] text-white dark:bg-white dark:text-[#111827]'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isPaid ? 'Paid' : 'Mark Paid'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setInvoiceOpen(true)}
                    className="w-full h-9 rounded-[10px] text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>View Invoice</span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <textarea
                      rows={3}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Write a quick note..."
                      className="w-full rounded-[10px] bg-gray-50 dark:bg-neutral-800/60 border-0 p-3 text-xs text-gray-800 dark:text-neutral-100 placeholder:text-gray-400 focus:outline-none resize-none"
                    />
                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        size="sm"
                        disabled={addingNote || !noteInput.trim()}
                        className="h-8 px-3 rounded-[8px] bg-[#111827] text-white dark:bg-white dark:text-[#111827] text-xs font-bold gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>{addingNote ? 'Saving...' : 'Add Note'}</span>
                      </Button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {(!client.notes || client.notes.length === 0) ? (
                      <p className="text-center py-8 text-xs text-gray-400">No notes yet.</p>
                    ) : (
                      [...client.notes].reverse().map((note, idx) => (
                        <div
                          key={note._id || idx}
                          className="p-3 rounded-[10px] bg-gray-50/80 dark:bg-neutral-800/40 space-y-1"
                        >
                          <p className="text-xs text-gray-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed">
                            {note.content}
                          </p>
                          {note.createdAt && (
                            <span className="text-[10px] text-gray-400 block">
                              {timeAgo(note.createdAt)}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>,
        document.body
      )}

      {client && (
        <WhatsAppModal
          open={whatsAppOpen}
          onOpenChange={setWhatsAppOpen}
          client={{
            name: client.name,
            phone: client.phone,
            date: client.date,
            status: client.status,
          }}
        />
      )}

      {client && (
        <InvoiceModal
          open={invoiceOpen}
          onOpenChange={setInvoiceOpen}
          client={client}
        />
      )}

      {client && (
        <DeleteClientModal
          client={deleteOpen ? client : null}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onDeleted={(deletedId) => {
            setDeleteOpen(false);
            onOpenChange(false);
            onDeleted?.(deletedId);
          }}
        />
      )}
    </>
  );
}
