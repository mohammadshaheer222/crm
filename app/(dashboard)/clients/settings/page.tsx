'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Plus,
  Edit2,
  Trash2,
  Check,
  Layers,
  MessageCircle,
  GripVertical,
  ArrowLeft,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Status, Requirement } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { notifyDataMutated } from '@/lib/events';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { toast } from 'sonner';
import { formatStatusWhatsAppMessage } from '@/lib/whatsapp';

const PRESET_COLORS = [
  '#111827', // Signature Green
  '#141414', // Carbon Black
  '#2563EB', // Blue
  '#16A34A', // Green
  '#D97706', // Amber
  '#9333EA', // Purple
  '#0891B2', // Cyan
  '#EA580C', // Orange
  '#4B5563', // Slate
  '#DB2777', // Pink
  '#0D9488', // Teal
];

export default function LeadSettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [statuses, setStatuses] = useState<Status[]>([]);
  const [loadingStatuses, setLoadingStatuses] = useState(true);
  const [seedingStatuses, setSeedingStatuses] = useState(false);

  // Status Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<Status | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#111827');
  const [whatsappMessage, setWhatsappMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete status
  const [deletingStatus, setDeletingStatus] = useState<Status | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Drag and Drop State
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Requirements & Services
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [newReqInput, setNewReqInput] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);

  const fetchStatuses = async () => {
    setLoadingStatuses(true);
    try {
      const res = await fetch('/api/statuses');
      if (res.ok) {
        const json = await res.json();
        setStatuses(json.data || []);
      }
    } catch {
      toast.error('Failed to load stages');
    } finally {
      setLoadingStatuses(false);
    }
  };

  const handleSeedDefaultStatuses = async () => {
    setSeedingStatuses(true);
    try {
      const res = await fetch('/api/statuses/seed', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to restore default statuses');
      toast.success(json.message || 'Default statuses added successfully');
      fetchStatuses();
      notifyDataMutated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error restoring default statuses';
      toast.error(msg);
    } finally {
      setSeedingStatuses(false);
    }
  };

  const fetchRequirements = async () => {
    try {
      const res = await fetch('/api/requirements');
      if (res.ok) {
        const json = await res.json();
        setRequirements(json.data || []);
      }
    } catch {
      toast.error('Failed to load services options');
    }
  };

  useEffect(() => {
    fetchStatuses();
    fetchRequirements();
  }, []);

  // Drag and Drop handlers for statuses
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) return;

    const reordered = [...statuses];
    const [movedItem] = reordered.splice(draggedIndex, 1);
    reordered.splice(dropIndex, 0, movedItem);

    // Optimistically update
    setStatuses(reordered);
    setDraggedIndex(null);

    // Save to database
    try {
      const res = await fetch('/api/statuses/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statuses: reordered.map((s, idx) => ({ _id: s._id, order: idx + 1 })),
        }),
      });
      if (!res.ok) throw new Error('Failed to save order');
      toast.success('Stage order updated');
      notifyDataMutated();
    } catch {
      toast.error('Failed to reorder stages');
      fetchStatuses();
    }
  };

  // Requirements add & delete
  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newReqInput.trim();
    if (!trimmed) return;

    setReqSubmitting(true);
    try {
      const res = await fetch('/api/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add');
      toast.success('Requirement option added');
      setNewReqInput('');
      fetchRequirements();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error adding requirement';
      toast.error(msg);
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleDeleteRequirement = async (id: string, reqName: string) => {
    try {
      const res = await fetch(`/api/requirements/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      toast.success(`"${reqName}" removed`);
      fetchRequirements();
    } catch {
      toast.error('Could not delete requirement');
    }
  };

  // Status Add & Edit
  const handleOpenAdd = () => {
    setEditingStatus(null);
    setName('');
    setColor('#111827');
    setWhatsappMessage('');
    setModalOpen(true);
  };

  const handleOpenEdit = (s: Status) => {
    setEditingStatus(s);
    setName(s.name);
    setColor(s.color);
    setWhatsappMessage(s.whatsappMessage || '');
    setModalOpen(true);
  };

  const handleInsertVariable = (variable: string) => {
    setWhatsappMessage((prev) => (prev ? `${prev} ${variable}` : variable));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Status name is required');
      return;
    }

    setSubmitting(true);
    try {
      const url = editingStatus
        ? `/api/statuses/${editingStatus._id}`
        : '/api/statuses';
      const method = editingStatus ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          color,
          whatsappMessage: whatsappMessage.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save status');

      toast.success(editingStatus ? 'Status updated' : 'Status added');
      setModalOpen(false);
      fetchStatuses();
      notifyDataMutated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error saving status';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStatus = async () => {
    if (!deletingStatus) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/statuses/${deletingStatus._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete');
      toast.success('Status deleted');
      setDeletingStatus(null);
      fetchStatuses();
      notifyDataMutated();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not delete status';
      toast.error(msg);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:hover:text-white rounded-[10px] -ml-2"
            >
              <Link href="/clients">
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                <span>Back to Leads</span>
              </Link>
            </Button>
          </div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Lead Stage Settings
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-0.5 font-medium">
            Manage stages, drag to reorder status columns and WhatsApp prefills, and configure services options.
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              size="sm"
              variant="outline"
              disabled={seedingStatuses}
              onClick={handleSeedDefaultStatuses}
              className="flex items-center gap-1.5 rounded-[10px] border-0 bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)] text-gray-700 dark:text-neutral-200 h-9 px-3 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${seedingStatuses ? 'animate-spin' : ''}`} />
              <span>{seedingStatuses ? 'Adding...' : 'Add Default Statuses'}</span>
            </Button>
            <Button
              size="sm"
              onClick={handleOpenAdd}
              className="flex items-center gap-2 bg-[var(--primary)] hover:opacity-90 text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-4 h-9 font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Stage</span>
            </Button>
          </div>
        )}
      </div>

      {/* Section 1: Draggable Lead Stages & WhatsApp Prefills */}
      <div className="bg-white dark:bg-[#14171d] rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-neutral-800">
          <div>
            <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#111827]" />
              <span>Lead Stages & WhatsApp Prefills ({statuses.length})</span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5 font-medium">
              Drag by the handle <span className="font-mono text-gray-700 dark:text-gray-300">::</span> to reorder status columns and WhatsApp templates.
            </p>
          </div>
        </div>

        {loadingStatuses ? (
          <div className="py-8 text-center text-xs text-gray-400 font-medium">
            Loading stages...
          </div>
        ) : statuses.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400 font-medium">
            No lead stages found. Click &ldquo;Add Stage&rdquo; to create one.
          </div>
        ) : (
          <div className="space-y-2.5">
            {statuses.map((s, index) => (
              <div
                key={s._id}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDrop={(e) => handleDrop(e, index)}
                className={`p-3.5 sm:p-4 rounded-2xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  draggedIndex === index
                    ? 'opacity-40 border-2 border-dashed border-[#111827] bg-red-50/20'
                    : 'bg-gray-50/80 hover:bg-gray-100/70 border border-gray-200/60 shadow-2xs'
                }`}
              >
                {/* Left: Drag Handle, Badge, Name, & Order */}
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="p-1.5 rounded-2xl text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 cursor-grab active:cursor-grabbing shrink-0"
                    title="Drag to reorder stage"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>

                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: s.color }}
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-gray-900 dark:text-white truncate">
                        {s.name}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-2xl bg-white border border-gray-200 text-gray-600">
                        Order #{index + 1}
                      </span>
                    </div>

                    {/* WhatsApp Template Preview */}
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500">
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {s.whatsappMessage ? (
                        <p className="truncate text-[11px] font-medium text-gray-600 dark:text-gray-300">
                          {s.whatsappMessage}
                        </p>
                      ) : (
                        <span className="text-[11px] text-gray-400 italic">
                          Default introductory message
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                {isAdmin && (
                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(s)}
                      className="h-8 px-2.5 text-xs font-bold gap-1 rounded-2xl border-gray-200 text-gray-700 hover:text-[#111827] cursor-pointer"
                      title="Edit stage & WhatsApp prefill"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeletingStatus(s)}
                      className="h-8 px-2.5 text-xs font-bold gap-1 rounded-2xl border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete stage"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Client Requirements & Services Options */}
      <div className="bg-white dark:bg-[#14171d] rounded-2xl shadow-xs border-none p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800">
          <div>
            <h2 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#111827]" />
              <span>Client Requirements & Services Options ({requirements.length})</span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5 font-medium">
              Options shown in inquiry intake, PDF proposals, and client profile inclusions.
            </p>
          </div>

          {/* Add Requirement Form */}
          <form onSubmit={handleAddRequirement} className="flex items-center gap-2">
            <Input
              placeholder="e.g. Drone Cinematography"
              value={newReqInput}
              onChange={(e) => setNewReqInput(e.target.value)}
              className="h-9 text-xs w-48 sm:w-60 rounded-2xl"
            />
            <Button
              type="submit"
              size="sm"
              disabled={reqSubmitting || !newReqInput.trim()}
              className="h-9 text-xs bg-[var(--primary)] hover:opacity-90 text-white font-bold gap-1 rounded-2xl shadow-xs px-3.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </Button>
          </form>
        </div>

        {/* Requirements Chips with EVERY SINGLE ONE having a clear delete button */}
        <div className="flex flex-wrap gap-2 pt-1">
          {requirements.length === 0 ? (
            <p className="text-xs text-gray-400 py-3 font-medium">
              No services added yet. Type a service name above and click Add.
            </p>
          ) : (
            requirements.map((req) => (
              <div
                key={req._id}
                className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-gray-50 dark:bg-neutral-800 border border-gray-200/80 text-xs font-bold text-gray-800 dark:text-neutral-200 shadow-2xs transition-colors hover:border-gray-300"
              >
                <span>{req.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteRequirement(req._id, req.name)}
                  className="p-1 rounded-2xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title={`Delete "${req.name}"`}
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Status Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl p-6 rounded-2xl">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="text-base font-black text-gray-900">
                {editingStatus ? `Edit Stage: ${editingStatus.name}` : 'New Stage'}
              </DialogTitle>
              <DialogDescription className="text-xs text-gray-500 font-medium">
                Customize stage name, badge color, and default WhatsApp prefill message.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label htmlFor="statusName" className="text-xs font-bold text-gray-700">
                  Stage Name
                </Label>
                <Input
                  id="statusName"
                  placeholder="e.g. Contract Sent"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-9 text-sm rounded-2xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-gray-700">Badge Color</Label>
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                        color.toLowerCase() === c.toLowerCase()
                          ? 'scale-110 ring-2 ring-offset-2 ring-[#111827]'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {color.toLowerCase() === c.toLowerCase() && (
                        <Check className="w-3.5 h-3.5 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* WhatsApp Prefill Message */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="whatsappMessage" className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    Prefill WhatsApp Message
                  </Label>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-gray-400">Insert:</span>
                    <button
                      type="button"
                      onClick={() => handleInsertVariable('{name}')}
                      className="px-1.5 py-0.5 text-[10px] rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-mono font-bold cursor-pointer"
                      title="Insert Client Name"
                    >
                      {'{name}'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertVariable('{date}')}
                      className="px-1.5 py-0.5 text-[10px] rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-mono font-bold cursor-pointer"
                      title="Insert Event Date"
                    >
                      {'{date}'}
                    </button>
                  </div>
                </div>

                <Textarea
                  id="whatsappMessage"
                  rows={4}
                  value={whatsappMessage}
                  onChange={(e) => setWhatsappMessage(e.target.value)}
                  placeholder="e.g. Hello {name}! 👋 Thank you for choosing our studio for your wedding on {date}..."
                  className="text-xs sm:text-sm font-sans resize-none leading-relaxed rounded-2xl"
                />
                <p className="text-[10px] text-gray-400 font-medium">
                  When opening WhatsApp for a lead in this stage, this message is automatically prefilled.
                </p>

                {whatsappMessage && (
                  <div className="mt-2 p-3 bg-gray-50 rounded-2xl border border-gray-200 text-xs text-gray-700">
                    <span className="text-[10px] font-bold text-emerald-700 block mb-1">
                      Live Preview (sample client):
                    </span>
                    <p className="whitespace-pre-line leading-relaxed text-gray-800 text-[11px]">
                      {formatStatusWhatsAppMessage(whatsappMessage, 'Rahul Sharma', '15 Dec 2026', name || 'Status')}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2 border-t border-gray-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
                className="rounded-2xl font-bold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs font-bold cursor-pointer"
              >
                {submitting ? 'Saving...' : editingStatus ? 'Update Stage' : 'Create Stage'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deletingStatus}
        onOpenChange={(open) => {
          if (!open) setDeletingStatus(null);
        }}
        title="Delete Stage"
        description={`Are you sure you want to delete stage "${deletingStatus?.name}"? You can only delete stages that currently have 0 active clients.`}
        confirmLabel="Delete"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleDeleteStatus}
      />
    </div>
  );
}
