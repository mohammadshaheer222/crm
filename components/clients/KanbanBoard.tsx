'use client';

import React, { useState, useMemo, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Copy,
  MapPin,
  MoreVertical,
  Plus,
  MessageCircle,
  Trash2,
  Edit2,
  ExternalLink,
  ArrowRight,
} from 'lucide-react';
import { Client, Status } from '@/types';
import { formatShortDate } from '@/lib/utils';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';
import { ClientQuickEditModal, EditField } from './ClientQuickEditModal';
import { DeleteClientModal } from './DeleteClientModal';
import { StatusBadge } from './StatusBadge';
import { FollowUpCardBanner } from './FollowUpCardBanner';
import { isFollowUpDue } from '@/lib/followUp';
import { notifyDataMutated } from '@/lib/events';
import { notifyStageChange } from '@/lib/sound';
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
  onSelectClient?: (client: Client) => void;
  onAddClientForStatus?: (statusId: string) => void;
  onOpenCallIntake?: (statusId?: string) => void;
  sort?: string;
  search?: string;
  paymentStatus?: string;
  district?: string;
}

import { SAMPLE_SCREENSHOT_LEADS } from '@/lib/sampleLeads';
export { SAMPLE_SCREENSHOT_LEADS };

export function KanbanBoard({
  clients: initialClients,
  statuses,
  onClientUpdated,
  onSelectClient,
  onAddClientForStatus,
  onOpenCallIntake,
  sort = 'newest',
  search = '',
  paymentStatus = 'all',
  district = 'all',
}: KanbanBoardProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const effectiveStatuses = useMemo(() => {
    return statuses || [];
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

  useEffect(() => {
    setOverrides({});
  }, [initialClients]);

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

    notifyStageChange(client.name || client.phone, targetStatus.name);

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
        notifyDataMutated();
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

    notifyStageChange(client.name || client.phone, newStatus.name);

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
        notifyDataMutated();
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
        <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 px-1">
          <span>Stages ({effectiveStatuses.length})</span>
          <span className="text-[#111827] dark:text-neutral-300 font-medium flex items-center gap-1">
            <span>Scroll horizontally</span>
            <span>→</span>
          </span>
        </div>

        {/* Horizontally Scrollable Kanban Pipeline */}
        {effectiveStatuses.length === 0 ? (
          <div className="bg-white dark:bg-[#14171d] rounded-[10px] p-8 text-center shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
            <p className="text-sm font-semibold text-gray-600 dark:text-neutral-300">
              No lead stages configured yet.
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Add stages in Lead Stage Settings to build your pipeline.
            </p>
          </div>
        ) : (
        <div className="w-full overflow-x-auto visible-horizontal-scrollbar pb-4 pt-1">
          <div className="flex flex-row gap-5 items-start w-max min-w-full">
            {effectiveStatuses.map((status) => {
              const columnClients = columns[String(status._id)] || [];
              const isDragOver = dragOverStatusId === status._id;

              // Use configured status color
              const dotColor = status.color || '#6366f1';
              const isSettledStage = /\b(booked|confirmed|lost)\b/i.test(status.name.trim());

              return (
                <div
                  key={status._id}
                  onDragOver={(e) => handleDragOverColumn(e, status._id)}
                  onDragLeave={(e) => handleDragLeaveColumn(e, status._id)}
                  onDrop={(e) => handleDrop(e, status)}
                  className={`flex flex-col gap-3 rounded-[12px] transition-all duration-200 w-[300px] sm:w-[325px] shrink-0 ${
                    isDragOver
                      ? 'ring-2 ring-[#111827] dark:ring-white bg-gray-100/40 dark:bg-neutral-800/30 p-1'
                      : ''
                  }`}
                >
                {/* Clean Column Header */}
                <div className="px-1.5 py-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <h3 className="font-bold text-xs sm:text-[13px] text-gray-900 dark:text-neutral-100 truncate">
                      {status.name}
                    </h3>
                    <span className="text-[11px] font-bold tabular-nums bg-gray-100 dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 px-1.5 py-0.5 rounded-[6px] shrink-0">
                      {columnClients.length}
                    </span>
                  </div>
                  {isSettledStage && (
                    <span className="text-[10px] font-medium text-gray-400 dark:text-neutral-500 shrink-0">
                      7d auto-move
                    </span>
                  )}
                </div>

                {/* Column Lead Cards Frame */}
                <div className="flex flex-col gap-3.5 min-h-[420px] rounded-[12px] bg-gray-50/70 dark:bg-[#0f1115] border border-gray-200/70 dark:border-neutral-800/80 p-3">
                  {columnClients.length === 0 ? (
                    <div
                      className={`flex flex-col items-center justify-center p-8 text-center rounded-[10px] border border-dashed transition-all ${
                        isDragOver
                          ? 'border-[#111827] dark:border-white bg-gray-100/50 dark:bg-neutral-800/40 text-[#111827] dark:text-white'
                          : 'border-gray-200/70 dark:border-neutral-800 bg-white/60 dark:bg-neutral-900/30 text-gray-400'
                      }`}
                    >
                      <p className="text-xs font-normal">
                        {isDragOver ? 'Drop lead here' : `No leads in ${status.name}`}
                      </p>
                      <button
                        type="button"
                        onClick={() => onAddClientForStatus?.(status._id)}
                        className="mt-2 text-xs font-semibold text-[#111827] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add lead
                      </button>
                    </div>
                  ) : (
                    columnClients.map((client) => {
                      const isDragging = draggingClientId === client._id;
                      const isFollowUpOverdue = isFollowUpDue(client);
                      const shortDate = client.createdAt ? formatShortDate(client.createdAt) : '';
                      const hasName = Boolean(client.name && client.name.trim());
                      const locationText = Array.from(
                        new Set([client.location?.trim(), client.district?.trim()].filter(Boolean))
                      ).join(', ');

                      return (
                        <div
                          key={client._id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, client)}
                          onDragEnd={handleDragEnd}
                          onClick={() => {
                            if (!isDragging) {
                              if (onSelectClient) {
                                onSelectClient(client);
                              } else {
                                router.push(`/clients?clientId=${client._id}`);
                              }
                            }
                          }}
                          className={`bg-white dark:bg-[#14171d] rounded-[12px] p-4 shadow-[0_2px_10px_rgb(0,0,0,0.03)] card-hover transition-all cursor-pointer select-none group flex flex-col justify-between gap-3.5 ${
                            isFollowUpOverdue
                              ? 'border border-red-500/45 dark:border-red-500/40'
                              : 'border border-gray-200/80 dark:border-neutral-800'
                          } ${
                            isDragging ? 'opacity-40 scale-95 ring-2 ring-[#111827] dark:ring-white rotate-1' : ''
                          }`}
                        >
                          <div className="space-y-2.5">
                            {/* Top Row: LD-xxxx + Copy ID | Date + Hover Menu */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {client.clientId && (
                                  <>
                                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 tracking-tight truncate">
                                      {client.clientId}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigator.clipboard?.writeText(client.clientId);
                                        toast.success('Lead ID copied');
                                      }}
                                      className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-neutral-200 cursor-pointer"
                                      title="Copy Lead ID"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  </>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {shortDate && (
                                  <span className="text-[11px] font-medium text-gray-400 dark:text-neutral-500">
                                    {shortDate}
                                  </span>
                                )}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      onClick={(e) => e.stopPropagation()}
                                      className="p-0.5 rounded text-gray-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-gray-700 dark:hover:text-neutral-200 transition-opacity cursor-pointer"
                                      title="Lead actions"
                                    >
                                      <MoreVertical className="w-3.5 h-3.5" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-40 rounded-[10px] border-0 shadow-lg" onClick={(e) => e.stopPropagation()}>
                                    <DropdownMenuItem
                                      onClick={() => {
                                        if (onSelectClient) {
                                          onSelectClient(client);
                                        } else {
                                          router.push(`/clients?clientId=${client._id}`);
                                        }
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
                            </div>

                            {/* Name & Phone */}
                            {hasName ? (
                              <div className="space-y-1.5">
                                <h4 className="font-bold text-[13.5px] leading-snug text-gray-900 dark:text-white truncate">
                                  {client.name}
                                </h4>
                                {client.phone && (
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-xs font-medium text-gray-600 dark:text-neutral-300 tabular-nums truncate">
                                      {client.phone}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigator.clipboard?.writeText(client.phone || '');
                                        toast.success('Phone copied');
                                      }}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 dark:hover:bg-neutral-700 text-[10px] font-semibold text-gray-600 dark:text-neutral-300 cursor-pointer shrink-0"
                                      title="Copy phone"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                      <span>Copy</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2 min-w-0">
                                <h4 className="font-bold text-[13.5px] leading-snug text-gray-900 dark:text-white tabular-nums truncate">
                                  {client.phone || 'Unnamed Lead'}
                                </h4>
                                {client.phone && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigator.clipboard?.writeText(client.phone || '');
                                      toast.success('Phone copied');
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 dark:hover:bg-neutral-700 text-[10px] font-semibold text-gray-600 dark:text-neutral-300 cursor-pointer shrink-0"
                                    title="Copy phone"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                    <span>Copy</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Location */}
                            {locationText && (
                              <p className="text-[11px] text-gray-500 dark:text-neutral-400 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                                <span className="truncate">{locationText}</span>
                              </p>
                            )}

                            <FollowUpCardBanner client={client} />
                          </div>

                          {/* Footer: Full-Width Status Selector + Subtle Move to Table */}
                          <div className="space-y-1">
                            <StatusBadge
                              status={client.status}
                              size="sm"
                              variant="subtle"
                              showDot
                              fullWidth
                              statuses={effectiveStatuses}
                              onStatusChange={(newStatus) => handleStatusChange(client, newStatus)}
                            />
                            {isSettledStage && (
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  try {
                                    const res = await fetch(`/api/clients/${client._id}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ movedToSettled: true }),
                                    });
                                    if (!res.ok) throw new Error('Failed');
                                    setDeletedIds((prev) => [...prev, client._id]);
                                    onClientUpdated?.(client);
                                    notifyDataMutated();
                                    toast.success('Removed from board (kept in Confirmed & Lost table)');
                                  } catch {
                                    toast.error('Could not move lead');
                                  }
                                }}
                                className="w-full py-1 text-[10px] font-semibold text-gray-400 hover:text-gray-700 dark:hover:text-neutral-200 inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                              >
                                <span>Hide from Board</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </button>
                            )}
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
        )}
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
