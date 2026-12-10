'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  Plus,
  MessageCircle,
  HardDrive,
  Video,
  Image as ImageIcon,
  CheckSquare,
  Film,
  BookOpen,
  Sparkles,
  Link as LinkIcon,
  Trash2,
  Edit2,
} from 'lucide-react';
import { Client, DeliverableMilestone, DEFAULT_DELIVERABLE_MILESTONES } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { openWhatsApp, formatMilestoneUpdateWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';

interface DeliverableTrackerProps {
  client: Client;
  onUpdate: (updatedDeliverables: DeliverableMilestone[]) => Promise<void>;
  readOnly?: boolean;
}

const MILESTONE_ICONS: Record<string, React.ReactNode> = {
  'raw-backup': <HardDrive className="w-4 h-4 text-slate-700" />,
  'teaser-reel': <Video className="w-4 h-4 text-purple-600" />,
  'photo-gallery': <ImageIcon className="w-4 h-4 text-blue-600" />,
  'photo-selections': <CheckSquare className="w-4 h-4 text-amber-600" />,
  'wedding-film': <Film className="w-4 h-4 text-rose-600" />,
  'album-shipped': <BookOpen className="w-4 h-4 text-emerald-600" />,
};

export function DeliverableTracker({ client, onUpdate, readOnly = false }: DeliverableTrackerProps) {
  const [deliverables, setDeliverables] = useState<DeliverableMilestone[]>(
    client.deliverables || []
  );
  const [saving, setSaving] = useState(false);

  // Sync with prop updates
  useEffect(() => {
    setDeliverables(client.deliverables || []);
  }, [client.deliverables]);

  // Link editor state
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');

  // Add / Edit Milestone Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [targetDaysInput, setTargetDaysInput] = useState('1');
  const [descriptionInput, setDescriptionInput] = useState('');

  // Calculate days elapsed since shoot
  const shootDate = client.date ? new Date(client.date) : null;
  const now = new Date();
  let daysElapsed = 0;
  let isShootPast = false;

  if (shootDate && !isNaN(shootDate.getTime())) {
    const diffTime = now.getTime() - shootDate.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      isShootPast = true;
      daysElapsed = diffDays;
    }
  }

  // Progress metrics
  const completedCount = deliverables.filter((m) => m.status === 'completed').length;
  const totalCount = deliverables.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Status Change Handler
  const handleStatusChange = async (
    milestoneId: string,
    newStatus: 'pending' | 'in-progress' | 'completed'
  ) => {
    if (readOnly) return;
    const updated = deliverables.map((m) => {
      if (m.id === milestoneId) {
        return {
          ...m,
          status: newStatus,
          completedAt: newStatus === 'completed' ? new Date().toISOString() : undefined,
        };
      }
      return m;
    });

    setDeliverables(updated);
    setSaving(true);
    try {
      await onUpdate(updated);
      toast.success(`Updated status to ${newStatus}`);
    } catch {
      toast.error('Failed to update milestone');
    } finally {
      setSaving(false);
    }
  };

  // Link Save Handler
  const handleSaveLink = async (milestoneId: string) => {
    if (readOnly) return;
    const updated = deliverables.map((m) => {
      if (m.id === milestoneId) {
        return {
          ...m,
          link: linkInput.trim() || undefined,
        };
      }
      return m;
    });

    setDeliverables(updated);
    setEditingLinkId(null);
    try {
      await onUpdate(updated);
      toast.success('Link attached');
    } catch {
      toast.error('Failed to save link');
    }
  };

  // WhatsApp Notification
  const handleNotifyClient = (milestone: DeliverableMilestone) => {
    if (!client.phone) {
      toast.error('No phone number saved for this client.');
      return;
    }

    const portalUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/portal/${client._id}`
        : undefined;

    const message = formatMilestoneUpdateWhatsAppMessage({
      name: client.name,
      milestoneTitle: milestone.title,
      link: milestone.link,
      portalUrl,
    });

    openWhatsApp(client.phone, client.name, message);
  };

  // Load Standard 6 Milestones
  const handleLoadStandardMilestones = async () => {
    setSaving(true);
    try {
      await onUpdate(DEFAULT_DELIVERABLE_MILESTONES);
      setDeliverables(DEFAULT_DELIVERABLE_MILESTONES);
      toast.success('Loaded 6 standard studio milestones');
    } catch {
      toast.error('Failed to load standard milestones');
    } finally {
      setSaving(false);
    }
  };

  // Open Create Milestone Modal
  const handleOpenCreate = () => {
    setEditingMilestoneId(null);
    setTitleInput('');
    setTargetDaysInput('1');
    setDescriptionInput('');
    setModalOpen(true);
  };

  // Open Edit Milestone Modal
  const handleOpenEdit = (m: DeliverableMilestone) => {
    setEditingMilestoneId(m.id);
    setTitleInput(m.title);
    setTargetDaysInput(String(m.targetDays || 1));
    setDescriptionInput(m.description || '');
    setModalOpen(true);
  };

  // Save New or Edited Milestone
  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) {
      toast.error('Please enter a milestone title');
      return;
    }

    let updated: DeliverableMilestone[];
    if (editingMilestoneId) {
      updated = deliverables.map((m) =>
        m.id === editingMilestoneId
          ? {
              ...m,
              title: titleInput.trim(),
              targetDays: parseInt(targetDaysInput, 10) || 1,
              description: descriptionInput.trim(),
            }
          : m
      );
    } else {
      const newMilestone: DeliverableMilestone = {
        id: `custom-${Date.now()}`,
        title: titleInput.trim(),
        targetDays: parseInt(targetDaysInput, 10) || 1,
        description: descriptionInput.trim(),
        status: 'pending',
      };
      updated = [...deliverables, newMilestone];
    }

    setDeliverables(updated);
    setModalOpen(false);
    try {
      await onUpdate(updated);
      toast.success(editingMilestoneId ? 'Milestone updated' : 'Milestone added');
    } catch {
      toast.error('Failed to save milestone');
    }
  };

  // Delete Milestone
  const handleDeleteMilestone = async (id: string) => {
    const updated = deliverables.filter((m) => m.id !== id);
    setDeliverables(updated);
    try {
      await onUpdate(updated);
      toast.success('Milestone removed');
    } catch {
      toast.error('Failed to remove milestone');
    }
  };

  return (
    <div className="space-y-4">
      {/* If empty: Render the empty state card */}
      {deliverables.length === 0 ? (
        <div className="bg-white dark:bg-[#14171d] p-8 sm:p-10 rounded-2xl shadow-xs text-center space-y-4 border-none">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              No Deliverables Configured
            </h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Add custom post-production deliverables manually for this client, or load the studio standard 6 milestones.
            </p>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
              <Button
                type="button"
                onClick={handleLoadStandardMilestones}
                disabled={saving}
                className="text-xs font-semibold bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs cursor-pointer h-9 px-4"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                <span>Load Standard 6 Milestones</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={handleOpenCreate}
                className="text-xs font-semibold rounded-2xl border-gray-200 cursor-pointer h-9 px-4"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5 text-gray-500" />
                <span>Add Custom Deliverable</span>
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* If deliverables exist: Render Progress Bar & Milestone Cards */
        <>
          <div className="bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl shadow-xs space-y-3 border-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white">
                    <Clock className="w-4 h-4" />
                  </span>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">
                    Deliverables & Milestones
                  </h3>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Turnaround tracking for raw footage, teaser, photo gallery, wedding film, and album.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                {shootDate && isShootPast && (
                  <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-2xl">
                    {daysElapsed} {daysElapsed === 1 ? 'day' : 'days'} elapsed
                  </span>
                )}

                <div className="text-xs font-bold text-gray-700 bg-gray-100 px-3 py-1 rounded-2xl">
                  {completedCount}/{totalCount} Done ({progressPercent}%)
                </div>

                {!readOnly && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleOpenCreate}
                    className="h-8 text-xs font-semibold bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    <span>Add Milestone</span>
                  </Button>
                )}
              </div>
            </div>

            <div className="w-full bg-gray-100 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-[var(--primary)] h-2 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-3">
            {deliverables.map((milestone) => {
              const isCompleted = milestone.status === 'completed';
              const isInProgress = milestone.status === 'in-progress';
              const icon = MILESTONE_ICONS[milestone.id] || <Sparkles className="w-4 h-4 text-[#111827]" />;

              return (
                <div
                  key={milestone.id}
                  className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#14171d] shadow-xs space-y-3 transition-all border-none ${
                    isCompleted
                      ? 'ring-1 ring-emerald-200 dark:ring-emerald-900/50'
                      : isInProgress
                      ? 'ring-1 ring-blue-200 dark:ring-blue-900/50'
                      : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="p-1.5 rounded-2xl bg-gray-50 dark:bg-neutral-800 shrink-0">
                          {icon}
                        </span>
                        <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {milestone.title}
                        </h4>
                        <span className="text-[11px] font-bold text-gray-600 bg-gray-100 dark:bg-neutral-800 px-2.5 py-0.5 rounded-full shrink-0">
                          Target: Day {milestone.targetDays}
                        </span>
                      </div>

                      {milestone.description && (
                        <p className="text-xs text-gray-500 dark:text-neutral-400 pl-8 leading-relaxed">
                          {milestone.description}
                        </p>
                      )}

                      {milestone.link && (
                        <div className="flex items-center gap-1.5 pl-8 pt-1">
                          <LinkIcon className="w-3.5 h-3.5 text-[#111827] shrink-0" />
                          <a
                            href={milestone.link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-[#111827] hover:underline truncate max-w-xs sm:max-w-md inline-block"
                          >
                            {milestone.link}
                          </a>
                        </div>
                      )}
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 self-end sm:self-auto shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(milestone)}
                          className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-2xl transition-colors cursor-pointer"
                          title="Edit milestone"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMilestone(milestone.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-colors cursor-pointer"
                          title="Delete milestone"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-gray-100 dark:border-neutral-800">
                    {!readOnly && (
                      <div className="grid grid-cols-3 bg-gray-100 dark:bg-neutral-800 p-1 rounded-2xl text-xs font-semibold w-full sm:w-72 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStatusChange(milestone.id, 'pending')}
                          className={`py-1.5 px-2 rounded-2xl transition-all text-center cursor-pointer ${
                            milestone.status === 'pending'
                              ? 'bg-white dark:bg-neutral-900 text-gray-900 dark:text-white shadow-xs font-bold'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(milestone.id, 'in-progress')}
                          className={`py-1.5 px-2 rounded-2xl transition-all text-center cursor-pointer ${
                            milestone.status === 'in-progress'
                              ? 'bg-blue-600 text-white shadow-xs font-bold'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          In Progress
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(milestone.id, 'completed')}
                          className={`py-1.5 px-2 rounded-2xl transition-all text-center cursor-pointer ${
                            milestone.status === 'completed'
                              ? 'bg-emerald-600 text-white shadow-xs font-bold'
                              : 'text-gray-500 hover:text-gray-900'
                          }`}
                        >
                          Done ✅
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2 justify-end">
                      {!readOnly && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingLinkId(milestone.id);
                            setLinkInput(milestone.link || '');
                          }}
                          className="h-8 px-3 text-xs font-semibold rounded-2xl border-gray-200 cursor-pointer"
                        >
                          <LinkIcon className="w-3.5 h-3.5 mr-1 text-gray-500" />
                          <span>{milestone.link ? 'Edit Link' : 'Add Link'}</span>
                        </Button>
                      )}

                      {client.phone && !readOnly && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleNotifyClient(milestone)}
                          className="h-8 px-3 text-xs font-semibold text-emerald-800 bg-emerald-50/50 hover:bg-emerald-100/70 border-emerald-200 rounded-2xl cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          <span>Notify Client</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {editingLinkId === milestone.id && !readOnly && (
                    <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <Input
                        placeholder="Paste Google Drive, Pixieset, or gallery URL..."
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        className="h-8 text-xs flex-1 rounded-2xl"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingLinkId(null)}
                          className="h-8 text-xs rounded-2xl"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleSaveLink(milestone.id)}
                          className="h-8 text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl cursor-pointer"
                        >
                          Save Link
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modal to Add / Edit Milestone (Rendered regardless of deliverables.length) */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl rounded-2xl font-sans p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-gray-900">
              {editingMilestoneId ? 'Edit Milestone' : 'Add Post-Production Milestone'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveMilestone} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Milestone Title</label>
              <Input
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="e.g. Wedding Film Final Cut & Color Grade"
                className="h-9 text-xs rounded-2xl"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Target Days after Shoot</label>
              <Input
                type="number"
                min="1"
                value={targetDaysInput}
                onChange={(e) => setTargetDaysInput(e.target.value)}
                placeholder="e.g. 35"
                className="h-9 text-xs font-mono rounded-2xl"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Description</label>
              <Textarea
                rows={3}
                value={descriptionInput}
                onChange={(e) => setDescriptionInput(e.target.value)}
                placeholder="Details of the deliverable and client instructions..."
                className="text-xs rounded-2xl"
              />
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
                className="text-xs rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl"
              >
                {editingMilestoneId ? 'Save Changes' : 'Add Milestone'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
