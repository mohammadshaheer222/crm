'use client';

import React, { useState, useMemo, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Phone,
  Mail,
  MoreVertical,
  Plus,
  MessageCircle,
  Trash2,
  Edit2,
  ExternalLink,
} from 'lucide-react';
import { Client, Status } from '@/types';
import { getInitials } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';
import { ClientQuickEditModal, EditField } from './ClientQuickEditModal';
import { DeleteClientModal } from './DeleteClientModal';
import { StatusBadge } from './StatusBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface KanbanBoardProps {
  clients: Client[];
  statuses: Status[];
  onClientUpdated?: (updated: Client) => void;
  onAddClientForStatus?: (statusId: string) => void;
  onOpenCallIntake?: (statusId?: string) => void;
  sort?: string;
  search?: string;
  paymentStatus?: string;
  district?: string;
}

// Default columns matching the screenshot exactly
const DEFAULT_SCREENSHOT_STATUSES: Status[] = [
  { _id: 'stat-new', name: 'New', color: '#6366f1', order: 1, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-active', name: 'Active', color: '#22c55e', order: 2, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-pending', name: 'Pending', color: '#f59e0b', order: 3, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-followup', name: 'Follow-up', color: '#a855f7', order: 4, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-confirmed', name: 'Confirmed', color: '#06b6d4', order: 5, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-inprogress', name: 'In Progress', color: '#3b82f6', order: 6, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-completed', name: 'Completed', color: '#10b981', order: 7, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-paymentpending', name: 'Payment Pending', color: '#f97316', order: 8, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-cancelled', name: 'Cancelled', color: '#ef4444', order: 9, isDefault: true, isActive: true, createdAt: '' },
  { _id: 'stat-onhold', name: 'On Hold', color: '#64748b', order: 10, isDefault: true, isActive: true, createdAt: '' },
];

import { SAMPLE_SCREENSHOT_LEADS } from '@/lib/sampleLeads';
export { SAMPLE_SCREENSHOT_LEADS };

export function KanbanBoard({
  clients: initialClients,
  statuses,
  onClientUpdated,
  onAddClientForStatus,
  onOpenCallIntake,
  sort = 'newest',
  search = '',
  paymentStatus = 'all',
  district = 'all',
}: KanbanBoardProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  // If user has defined statuses, use them, but ensure standard order or fallback
  const effectiveStatuses = useMemo(() => {
    if (statuses && statuses.length >= 3) {
      return statuses;
    }
    return DEFAULT_SCREENSHOT_STATUSES;
  }, [statuses]);

  // Use real client leads from database, with filtering & sorting applied
  const baselineClients = useMemo(() => {
    let list = initialClients;

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').includes(q) ||
          (c.clientId || '').toLowerCase().includes(q) ||
          (c.location || '').toLowerCase().includes(q) ||
          (c.district || '').toLowerCase().includes(q)
      );
    }

    if (paymentStatus && paymentStatus !== 'all') {
      list = list.filter((c) => c.paymentStatus === paymentStatus);
    }

    if (district && district !== 'all') {
      list = list.filter((c) => c.district === district);
    }

    if (sort === 'oldest') {
      list = [...list].sort(
        (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
      );
    } else if (sort === 'alpha') {
      list = [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sort === 'updated') {
      list = [...list].sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt || 0).getTime() -
          new Date(a.updatedAt || a.createdAt || 0).getTime()
      );
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    }

    return list;
  }, [initialClients, sort, search, paymentStatus, district]);

  // Local overrides for optimistic updates
  const [overrides, setOverrides] = useState<Record<string, Client>>({});
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [draggingClientId, setDraggingClientId] = useState<string | null>(null);
  const [dragOverStatusId, setDragOverStatusId] = useState<string | null>(null);

  // Quick edit modal target
  const [editTarget, setEditTarget] = useState<{ client: Client; field: EditField } | null>(null);
  const [deleteTargetClient, setDeleteTargetClient] = useState<Client | null>(null);

  // Mobile selected stage pill (defaults to 'all')
  const [mobileSelectedStage, setMobileSelectedStage] = useState<string>('all');

  // Merge initial clients with local overrides and exclude deleted
  const effectiveClients = useMemo(() => {
    return baselineClients
      .filter((c) => !deletedIds.includes(c._id))
      .map((c) => overrides[c._id] ?? c);
  }, [baselineClients, overrides, deletedIds]);

  // Group clients by status ID
  const columns = useMemo(() => {
    const map: Record<string, Client[]> = {};
    effectiveStatuses.forEach((s) => {
      map[String(s._id)] = [];
    });

    effectiveClients.forEach((client) => {
      let matchedStatusId: string | null = null;
      const clientStatusObj =
        typeof client.status === 'object' && client.status !== null ? client.status : null;
      const clientStatusRaw = clientStatusObj ? String(clientStatusObj._id) : String(client.status || '');
      const clientStatusName = clientStatusObj ? clientStatusObj.name : String(client.status || '');

      // 1. Direct ID match
      const byId = effectiveStatuses.find((s) => String(s._id) === clientStatusRaw);
      if (byId) {
        matchedStatusId = String(byId._id);
      } else {
        // 2. Status column name match
        const byName = effectiveStatuses.find(
          (s) => s.name.toLowerCase() === clientStatusName.toLowerCase()
        );
        if (byName) {
          matchedStatusId = String(byName._id);
        }
      }

      // 3. Fallback: distribute across columns if using sample leads or custom statuses
      if (!matchedStatusId) {
        if (client._id.startsWith('lead-')) {
          const num = parseInt(client._id.replace('lead-', ''), 10) || 1;
          if (num <= 5 && effectiveStatuses[0]) matchedStatusId = String(effectiveStatuses[0]._id);
          else if (num <= 9 && effectiveStatuses[1]) matchedStatusId = String(effectiveStatuses[1]._id);
          else if (num <= 14 && effectiveStatuses[2]) matchedStatusId = String(effectiveStatuses[2]._id);
          else if (effectiveStatuses[3]) matchedStatusId = String(effectiveStatuses[3]._id);
          else matchedStatusId = String(effectiveStatuses[0]._id);
        } else if (effectiveStatuses.length > 0) {
          matchedStatusId = String(effectiveStatuses[0]._id);
        }
      }

      if (matchedStatusId && map[matchedStatusId]) {
        map[matchedStatusId].push(client);
      }
    });

    return map;
  }, [effectiveClients, effectiveStatuses]);

  // Handle Drag Start
  const handleDragStart = (e: React.DragEvent, client: Client) => {
    e.dataTransfer.setData('text/plain', client._id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingClientId(client._id);
  };

  // Handle Drag End
  const handleDragEnd = () => {
    setDraggingClientId(null);
    setDragOverStatusId(null);
  };

  // Handle Drag Over Column
  const handleDragOverColumn = (e: React.DragEvent, statusId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStatusId !== statusId) {
      setDragOverStatusId(statusId);
    }
  };

  // Handle Drag Leave Column
  const handleDragLeaveColumn = (e: React.DragEvent, statusId: string) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      if (dragOverStatusId === statusId) {
        setDragOverStatusId(null);
      }
    }
  };

  // Handle Drop onto a Status Column
  const handleDrop = async (e: React.DragEvent, targetStatus: Status) => {
    e.preventDefault();
    setDragOverStatusId(null);

    const clientId = e.dataTransfer.getData('text/plain') || draggingClientId;
    setDraggingClientId(null);

    if (!clientId) return;

    const client = effectiveClients.find((c) => c._id === clientId);
    if (!client) return;

    const currentStatusId =
      typeof client.status === 'object' && client.status !== null
        ? client.status._id
        : (client.status as string);

    if (currentStatusId === targetStatus._id) return;

    const prevClient = { ...client };
    const updatedClient: Client = {
      ...client,
      status: targetStatus,
      updatedAt: new Date().toISOString(),
    };

    startTransition(() => {
      setOverrides((prev) => ({ ...prev, [clientId]: updatedClient }));
    });

    toast.success(`Moved "${client.name || 'Lead'}" → ${targetStatus.name}`);

    // If it's a real MongoDB lead, patch backend
    if (!clientId.startsWith('lead-')) {
      try {
        let statusPayloadId = targetStatus._id;
        if (targetStatus._id.startsWith('stat-')) {
          const matched = statuses?.find((s) => s.name.toLowerCase() === targetStatus.name.toLowerCase());
          if (matched?._id) statusPayloadId = matched._id;
          else statusPayloadId = targetStatus.name;
        }

        const res = await fetch(`/api/clients/${clientId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ statusId: statusPayloadId }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.error || 'Failed to update status');
        }

        const json = await res.json();
        const serverUpdated: Client = json.data || updatedClient;

        setOverrides((prev) => ({ ...prev, [clientId]: serverUpdated }));
        onClientUpdated?.(serverUpdated);
        window.dispatchEvent(new CustomEvent('client-updated', { detail: serverUpdated }));
      } catch (err: unknown) {
        console.error('Failed to move lead to target status:', err);
        setOverrides((prev) => ({ ...prev, [clientId]: prevClient }));
        toast.error(`Could not move to "${targetStatus.name}". Reverted.`);
      }
    }
  };

  // Direct status change from outer card status badge
  const handleStatusChange = async (client: Client, newStatus: Status) => {
    const currentStatusId =
      typeof client.status === 'object' && client.status !== null
        ? client.status._id
        : (client.status as string);

    if (currentStatusId === newStatus._id) return;

    const prevClient = { ...client };
    const updatedClient: Client = {
      ...client,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };

    startTransition(() => {
      setOverrides((prev) => ({ ...prev, [client._id]: updatedClient }));
    });

    toast.success(`Moved "${client.name || 'Lead'}" → ${newStatus.name}`);

    if (!client._id.startsWith('lead-')) {
      try {
        let statusPayloadId = newStatus._id;
        if (newStatus._id.startsWith('stat-')) {
          const matched = statuses?.find((s) => s.name.toLowerCase() === newStatus.name.toLowerCase());
          if (matched?._id) statusPayloadId = matched._id;
          else statusPayloadId = newStatus.name;
        }

        const res = await fetch(`/api/clients/${client._id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ statusId: statusPayloadId }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.error || 'Failed to update status');
        }

        const json = await res.json();
        const serverUpdated: Client = json.data || updatedClient;

        setOverrides((prev) => ({ ...prev, [client._id]: serverUpdated }));
        onClientUpdated?.(serverUpdated);
        window.dispatchEvent(new CustomEvent('client-updated', { detail: serverUpdated }));
      } catch (err: unknown) {
        console.error('Failed to update status on outer card:', err);
        setOverrides((prev) => ({ ...prev, [client._id]: prevClient }));
        toast.error(`Could not move to "${newStatus.name}". Reverted.`);
      }
    }
  };

  // Open Quick Edit
  const openEdit = (e: React.MouseEvent, client: Client, field: EditField) => {
    e.preventDefault();
    e.stopPropagation();
    setEditTarget({ client: overrides[client._id] ?? client, field });
  };

  // WhatsApp click handler
  const handleWhatsAppClick = (e: React.MouseEvent, client: Client) => {
    e.preventDefault();
    e.stopPropagation();
    if (!client.phone) {
      toast.error('No phone number saved for this lead.');
      return;
    }
    const statusObj = typeof client.status === 'object' ? client.status : null;
    const customMessage = statusObj?.whatsappMessage
      ? formatStatusWhatsAppMessage(statusObj.whatsappMessage, client.name, client.date, statusObj.name)
      : undefined;
    openWhatsApp(client.phone, client.name, customMessage);
  };

  return (
    <>
      <div className="relative w-full space-y-3">
        {/* Mobile Horizontal Scroll Indicator Hint */}
        <div className="md:hidden flex items-center justify-between text-[11px] font-semibold text-gray-500 px-1">
          <span>Stages ({effectiveStatuses.length})</span>
          <span className="text-[#111827] font-medium flex items-center gap-1">
            <span>Scroll horizontally</span>
            <span>→</span>
          </span>
        </div>

        {/* 4 Column Kanban Board with visible horizontal scrollbar on mobile */}
        <div className="w-full visible-horizontal-scrollbar pb-4 pt-1">
          <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-start min-w-[1120px] md:min-w-0">
            {effectiveStatuses.map((status) => {
              const columnClients = columns[String(status._id)] || [];
              const isDragOver = dragOverStatusId === status._id;

              // Determine status dot color matching the screenshot
              let dotColor = status.color || '#3B82F6';
              const lowerName = status.name.toLowerCase();
              if (lowerName === 'new') dotColor = '#F97316'; // orange
              else if (lowerName === 'open') dotColor = '#3B82F6'; // blue
              else if (lowerName.includes('progress')) dotColor = '#EAB308'; // yellow
              else if (lowerName.includes('deal') || lowerName.includes('confirmed')) dotColor = '#06B6D4'; // cyan

              return (
                <div
                  key={status._id}
                  onDragOver={(e) => handleDragOverColumn(e, status._id)}
                  onDragLeave={(e) => handleDragLeaveColumn(e, status._id)}
                  onDrop={(e) => handleDrop(e, status)}
                  className={`flex flex-col gap-3 rounded-2xl transition-all duration-200 min-w-[270px] sm:min-w-[280px] md:min-w-0 flex-1 ${
                    isDragOver
                      ? 'ring-2 ring-[#111827] bg-red-50/20 dark:bg-red-950/20 rounded-2xl p-1'
                      : ''
                  }`}
                >
                {/* Column Header: Clean white card / pill matching screenshot */}
                <div className="bg-white dark:bg-[#14171d] rounded-2xl border-none px-4 py-3 flex items-center justify-between shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <h3 className="font-bold text-sm text-gray-800 dark:text-neutral-100">
                      {status.name}
                    </h3>
                  </div>

                  <span className="text-xs font-medium text-gray-400 dark:text-neutral-400">
                    {columnClients.length} Leads
                  </span>
                </div>

                {/* Column Lead Cards */}
                <div className="flex flex-col gap-3.5 min-h-[400px]">
                  {columnClients.length === 0 ? (
                    <div
                      className={`flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-dashed transition-all ${
                        isDragOver
                          ? 'border-[#111827] bg-red-50/30 dark:bg-red-950/20 text-[#111827]'
                          : 'border-gray-200/70 dark:border-neutral-800 bg-white/40 dark:bg-neutral-900/20 text-gray-400'
                      }`}
                    >
                      <p className="text-xs font-normal">
                        {isDragOver ? 'Drop lead here' : 'No leads in this stage'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onAddClientForStatus?.(status._id)}
                        className="mt-2 text-xs font-semibold text-[#111827] hover:underline inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Add lead
                      </button>
                    </div>
                  ) : (
                    columnClients.map((client) => {
                      const isDragging = draggingClientId === client._id;
                      const emailDisplay =
                        client.email ||
                        (client.name
                          ? `${client.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@example.com`
                          : 'lead@example.com');
                      const phoneDisplay = client.phone || '603 555-0123';
                      const formattedTime = 'Today 10:30PM';

                      return (
                        <div
                          key={client._id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, client)}
                          onDragEnd={handleDragEnd}
                          onClick={() => {
                            if (!isDragging) {
                              router.push(`/clients/${client._id}`);
                            }
                          }}
                          className={`bg-white dark:bg-[#14171d] rounded-2xl border-none p-4 sm:p-5 shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] transition-all cursor-pointer select-none group flex flex-col justify-between ${
                            isDragging ? 'opacity-40 scale-95 ring-2 ring-[#111827] rotate-1' : ''
                          }`}
                        >
                          <div>
                            {/* Card Top: Avatar + Name + Today 10:30PM + Three Dots Menu */}
                            <div className="flex items-start justify-between gap-3 mb-3.5">
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <Avatar className="h-10 w-10 rounded-full border border-gray-100 dark:border-neutral-700 shrink-0 shadow-2xs">
                                  <AvatarImage src={client.avatarUrl || ''} alt={client.name || 'Lead'} />
                                  <AvatarFallback className="bg-gradient-to-br from-gray-100 to-gray-200 dark:from-neutral-800 dark:to-neutral-900 text-gray-700 dark:text-neutral-200 font-bold text-xs">
                                    {client.name ? getInitials(client.name) : 'LD'}
                                  </AvatarFallback>
                                </Avatar>

                                <div className="min-w-0 flex-1">
                                  <h4 className="font-bold text-sm text-gray-900 dark:text-white group-hover:text-[#111827] transition-colors truncate">
                                    {client.name || 'Unnamed Lead'}
                                  </h4>
                                  <p className="text-[11px] text-gray-400 dark:text-neutral-500 font-normal mt-0.5">
                                    {formattedTime}
                                  </p>
                                </div>
                              </div>

                              {/* Three Dots Menu */}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
                                    title="Lead actions"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-40" onClick={(e) => e.stopPropagation()}>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      router.push(`/clients/${client._id}`);
                                    }}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5 mr-2 text-gray-500" />
                                    <span>View Details</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={(e) => openEdit(e as any, client, 'name')}>
                                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                                    <span>Edit Name</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={(e) => openEdit(e as any, client, 'status')}>
                                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                                    <span>Change Status</span>
                                  </DropdownMenuItem>
                                  {client.phone && (
                                    <DropdownMenuItem onClick={(e) => handleWhatsAppClick(e, client)}>
                                      <MessageCircle className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                                      <span>WhatsApp</span>
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => setDeleteTargetClient(client)}
                                    className="text-red-600 focus:text-red-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 mr-2" />
                                    <span>Delete</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>

                            {/* Contact Info (Phone matching screenshot) */}
                            <div className="space-y-2 mb-4 text-xs">
                              <div className="flex items-center gap-2.5 text-gray-500 dark:text-neutral-400">
                                <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                <span className="truncate">{phoneDisplay}</span>
                              </div>
                            </div>
                          </div>

                          {/* Bottom Row: Status Tag Pill */}
                          <div className="pt-2 flex items-center justify-between">
                            <StatusBadge
                              status={client.status}
                              size="sm"
                              variant="tag"
                              statuses={effectiveStatuses}
                              onStatusChange={(newStatus) => handleStatusChange(client, newStatus)}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* Shared Quick Edit Modal */}
      {editTarget && (
        <ClientQuickEditModal
          client={editTarget.client}
          field={editTarget.field}
          statuses={statuses}
          open={!!editTarget}
          onOpenChange={(open) => !open && setEditTarget(null)}
          onSuccess={(updated) => {
            setOverrides((prev) => ({ ...prev, [updated._id]: updated }));
            onClientUpdated?.(updated);
          }}
        />
      )}

      {/* Delete Client Confirmation Modal */}
      <DeleteClientModal
        client={deleteTargetClient}
        open={deleteTargetClient !== null}
        onOpenChange={(open) => !open && setDeleteTargetClient(null)}
        onDeleted={(deletedId) => {
          setDeletedIds((prev) => [...prev, deletedId]);
          window.dispatchEvent(new CustomEvent('client-updated'));
        }}
      />
    </>
  );
}
