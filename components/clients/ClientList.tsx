'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Kanban,
  LayoutGrid,
  List,
  Users,
  MessageCircle,
  Calendar,
  ArrowRight,
  IndianRupee,
  RotateCcw,
  MapPin,
  Trash2,
  Edit2,
} from 'lucide-react';
import { Client, Status } from '@/types';
import { ClientCard } from './ClientCard';
import { StatusBadge } from './StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate, timeAgo } from '@/lib/utils';
import { notifyStageChange } from '@/lib/sound';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { ClientQuickEditModal, EditField } from './ClientQuickEditModal';
import { DeleteClientModal } from './DeleteClientModal';
import { KanbanBoard } from './KanbanBoard';
import { ShootCalendar } from '@/components/calendar/ShootCalendar';
import { ClientMapTracker } from './ClientMapTracker';
import { toast } from 'sonner';

export type ViewMode = 'kanban' | 'calendar' | 'grid' | 'table' | 'map';

interface ClientListProps {
  clients: Client[];
  total: number;
  totalPages: number;
  page: number;
  statuses?: Status[];
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  onPageChange: (newPage: number) => void;
  onAddClient: () => void;
  onAddClientForStatus?: (statusId: string) => void;
  onClientUpdated?: (updated: Client) => void;
  onSelectClient?: (client: Client) => void;
  onOpenCallIntake?: (statusId?: string) => void;
  sort?: string;
  search?: string;
  paymentStatus?: string;
  district?: string;
}

export function ClientList({
  clients: initialClients,
  total,
  totalPages,
  page,
  statuses = [],
  viewMode: controlledViewMode,
  onViewModeChange,
  onPageChange,
  onAddClient,
  onAddClientForStatus,
  onClientUpdated,
  onSelectClient,
  onOpenCallIntake,
  sort,
  search,
  paymentStatus,
  district,
}: ClientListProps) {
  const [internalViewMode, setInternalViewMode] = useState<ViewMode>('kanban');
  const viewMode = controlledViewMode ?? internalViewMode;

  const setViewMode = (mode: ViewMode) => {
    setInternalViewMode(mode);
    onViewModeChange?.(mode);
  };

  const [overrides, setOverrides] = useState<Record<string, Client>>({});
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [editTarget, setEditTarget] = useState<{ client: Client; field: EditField } | null>(null);
  const [deleteTargetClient, setDeleteTargetClient] = useState<Client | null>(null);

  useEffect(() => {
    setOverrides({});
  }, [initialClients]);

  const clients = initialClients
    .filter((c) => !deletedIds.includes(c._id))
    .map((c) => overrides[c._id] ?? c);

  const handleUpdated = (updated: Client) => {
    setOverrides((prev) => ({ ...prev, [updated._id]: updated }));
    onClientUpdated?.(updated);
  };

  const handleDeleted = (id: string) => {
    setDeletedIds((prev) => [...prev, id]);
  };

  const handleMoveToNew = async (e: React.MouseEvent, client: Client) => {
    e.preventDefault();
    e.stopPropagation();
    const newStatus =
      statuses.find((s) => s.name.toLowerCase() === 'new') ||
      statuses.find((s) => s.isDefault) ||
      statuses[0];
    if (!newStatus) return;

    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statusId: newStatus._id }),
      });
      if (!res.ok) throw new Error('Update failed');
      const { data } = await res.json();
      notifyStageChange(client.name || client.phone, 'New');
      handleUpdated(data);
      window.dispatchEvent(new CustomEvent('client-updated', { detail: data }));
    } catch {
      toast.error('Could not move to New');
    }
  };

  const handleDeleteClient = (e: React.MouseEvent, client: Client) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteTargetClient(client);
  };

  const openEdit = (e: React.MouseEvent, client: Client, field: EditField) => {
    e.preventDefault();
    e.stopPropagation();
    setEditTarget({ client: overrides[client._id] ?? client, field });
  };

  // If no clients and NOT in kanban, calendar, or map mode, show empty state
  if (clients.length === 0 && viewMode !== 'kanban' && viewMode !== 'map' && viewMode !== 'calendar') {
    return (
      <EmptyState
        icon={Users}
        title="No clients found"
        description="Get started by adding your first client or adjust your search filters."
        actionLabel="Add Client"
        onAction={onAddClient}
      />
    );
  }

  return (
    <>
      <div className="space-y-4">
        {/* Optional top bar if not controlled */}
        {!controlledViewMode && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-gray-500 font-medium">
              Showing <span className="font-semibold text-gray-900 dark:text-white">{total > 0 ? total : clients.length}</span> leads
            </p>

            {/* View mode switcher: Text only in exact order: board, cards, list, calendar, map */}
            <div className="flex items-center bg-gray-100/90 dark:bg-neutral-900/90 p-1 rounded-2xl border border-gray-200/60 dark:border-neutral-800 self-start sm:self-auto overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`px-3 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-white dark:bg-[#1a1e27] text-[#111827] shadow-xs'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#1a1e27] text-[#111827] shadow-xs'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#1a1e27] text-[#111827] shadow-xs'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-3 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-[#1a1e27] text-[#111827] shadow-xs'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-3 py-1.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-white dark:bg-[#1a1e27] text-[#111827] shadow-xs'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Map
              </button>
            </div>
          </div>
        )}

        {/* View Content */}
        {viewMode === 'map' ? (
          <ClientMapTracker
            clients={clients}
            statuses={statuses}
            onClientUpdated={handleUpdated}
            onAddClient={onAddClient}
            onSelectClient={onSelectClient}
          />
        ) : viewMode === 'calendar' ? (
          <ShootCalendar
            onShootClick={
              onSelectClient
                ? (shoot) => onSelectClient({ _id: shoot._id, name: shoot.name } as Client)
                : undefined
            }
          />
        ) : viewMode === 'kanban' ? (
          /* Kanban Drag & Drop Pipeline View */
          <KanbanBoard
            clients={clients}
            statuses={statuses}
            onClientUpdated={handleUpdated}
            onSelectClient={onSelectClient}
            onAddClientForStatus={onAddClientForStatus}
            onOpenCallIntake={onOpenCallIntake}
            sort={sort}
            search={search}
            paymentStatus={paymentStatus}
            district={district}
          />
        ) : viewMode === 'grid' ? (
          /* Grid View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {clients.map((client) => (
              <ClientCard
                key={client._id}
                client={overrides[client._id] ?? client}
                statuses={statuses}
                onSelectClient={onSelectClient}
                onUpdated={handleUpdated}
                onDeleted={handleDeleted}
              />
            ))}
          </div>
        ) : (
          /* Table View */
          <div className="bg-white dark:bg-[#14171d] rounded-[10px] border-0 overflow-x-auto shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50/70 dark:bg-neutral-900/60 border-b border-gray-100 dark:border-neutral-800">
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Client</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Phone</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#111827] dark:text-white" />
                      Event Date
                    </div>
                  </TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Program</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Price & Payment</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Status</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Notes</TableHead>
                  <TableHead className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Added</TableHead>
                  <TableHead className="w-20"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clients.map((c) => {
                  const latestNote =
                    c.notes && c.notes.length > 0 ? c.notes[c.notes.length - 1] : null;
                  const currentStName =
                    typeof c.status === 'object' && c.status !== null
                      ? c.status.name
                      : (c.status as string);
                  const isNewSt = (currentStName || '').toLowerCase() === 'new';

                  return (
                    <TableRow key={c._id} className="hover:bg-gray-50/60 dark:hover:bg-neutral-800/40">
                      {/* Name */}
                      <TableCell className="max-w-[200px]">
                        <button
                          type="button"
                          onClick={(e) => openEdit(e, c, 'name')}
                          className="text-left w-full font-bold text-[#141414] dark:text-white hover:text-[#111827] dark:hover:text-neutral-200 transition-colors truncate block"
                          title="Click to edit name"
                        >
                          {c.name || <span className="text-gray-400 italic font-normal">+ Add name</span>}
                        </button>
                        {latestNote && (
                          <p className="text-xs text-gray-400 line-clamp-1 mt-0.5 font-normal">
                            {latestNote.content}
                          </p>
                        )}
                      </TableCell>

                      {/* Phone */}
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => openEdit(e, c, 'phone')}
                            className="text-xs text-gray-700 font-mono hover:text-[#111827] transition-colors whitespace-nowrap"
                            title="Click to edit phone"
                          >
                            {c.phone || <span className="text-gray-400 italic">+ Add phone</span>}
                          </button>
                          {c.phone && (
                            <button
                              type="button"
                              onClick={() => {
                                const statusObj = typeof c.status === 'object' ? c.status : null;
                                const customMessage = statusObj?.whatsappMessage
                                  ? formatStatusWhatsAppMessage(
                                      statusObj.whatsappMessage,
                                      c.name,
                                      c.date,
                                      statusObj.name
                                    )
                                  : undefined;
                                openWhatsApp(c.phone!, c.name, customMessage);
                              }}
                              className="p-1 text-green-600 hover:text-green-700 hover:bg-green-50 rounded shrink-0"
                              title="Open WhatsApp with status prefill"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </TableCell>

                      {/* Date */}
                      <TableCell className="whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => openEdit(e, c, 'date')}
                          title="Click to set event date"
                          className="transition-colors text-left"
                        >
                          {c.date ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-800 font-semibold text-xs border border-gray-200/60 hover:bg-gray-200/60 transition-colors whitespace-nowrap">
                                <Calendar className="w-3 h-3 text-[#111827] shrink-0" />
                                {formatDate(c.date)}
                              </span>
                              {c.dates && c.dates.length > 1 && (
                                <span className="block text-[10px] text-gray-500 font-medium mt-0.5">
                                  +{c.dates.length - 1} more days
                                </span>
                              )}
                              {(c.district || c.location) && (
                                <span className="block text-[10px] text-gray-500 mt-0.5 truncate max-w-[150px]">
                                  📍 {c.district ? `${c.district}${c.location ? ` • ${c.location}` : ''}` : c.location}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 italic hover:text-[#111827] transition-colors">
                              + Set date
                            </span>
                          )}
                        </button>
                      </TableCell>

                      {/* Programs */}
                      <TableCell className="max-w-[220px]">
                        {(() => {
                          const programs =
                            c.eventPrograms && c.eventPrograms.length > 0
                              ? c.eventPrograms.map((ep) => ep.program?.trim()).filter(Boolean)
                              : [];
                          const items = programs.length > 0 ? programs : c.requirements || [];
                          return items.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {items.map((item, i) => (
                                <span
                                  key={i}
                                  className="inline-block text-[10px] font-semibold text-gray-700 bg-gray-100 border border-gray-200/60 px-2 py-0.5 rounded-full truncate max-w-[140px]"
                                  title={item}
                                >
                                  {item}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 italic">—</span>
                          );
                        })()}
                      </TableCell>

                      {/* Work Price & Payment */}
                      <TableCell className="whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => openEdit(e, c, 'price')}
                          className="text-left group/price"
                          title="Click to edit work price & payment"
                        >
                          <div className="flex items-center gap-1 font-bold text-[#141414] group-hover/price:text-[#111827] font-mono text-xs">
                            <IndianRupee className="w-3 h-3 text-[#141414]" />
                            <span>
                              {c.workPrice ? c.workPrice.toLocaleString('en-IN') : <span className="text-gray-400 italic font-normal">+ Set Price</span>}
                            </span>
                          </div>
                          <div className="text-[10px] mt-0.5">
                            {c.paymentStatus === 'fully-paid' ? (
                              <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">Paid ✅</span>
                            ) : c.advancePaid ? (
                              <span className="text-blue-700 font-semibold font-mono">Adv: ₹{c.advancePaid.toLocaleString('en-IN')}</span>
                            ) : (
                              <span className="text-gray-400">Unpaid</span>
                            )}
                          </div>
                        </button>
                      </TableCell>

                      {/* Status */}
                      <TableCell>
                        <button
                          type="button"
                          onClick={(e) => openEdit(e, c, 'status')}
                          title="Click to change status"
                          className="hover:scale-105 hover:opacity-80 active:scale-95 transition-all"
                        >
                          <StatusBadge status={c.status} />
                        </button>
                      </TableCell>

                      {/* Notes count */}
                      <TableCell className="text-xs text-gray-500">
                        {c.notes?.length || 0}
                      </TableCell>

                      {/* Added */}
                      <TableCell
                        className="text-xs text-gray-400 whitespace-nowrap"
                        title={formatDate(c.createdAt)}
                      >
                        {timeAgo(c.createdAt)}
                      </TableCell>

                      {/* Actions: Move to New + View */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {!isNewSt && (
                            <button
                              type="button"
                              onClick={(e) => handleMoveToNew(e, c)}
                              className="text-[10px] font-semibold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 rounded px-1.5 py-1 transition-colors flex items-center gap-0.5 whitespace-nowrap"
                              title="Move back to New column"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              <span>To New</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => openEdit(e, c, 'all')}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-2xl text-gray-400 hover:text-[#111827] hover:bg-gray-100 transition-colors"
                            title="Edit shoot date, phone, rate & details"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteClient(e, c)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-2xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            title="Delete client"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectClient?.(c)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-2xl text-gray-400 hover:text-[#111827] hover:bg-gray-100 transition-colors cursor-pointer"
                            title="View client"
                          >
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination (only in grid and table view, kanban, calendar and map show full dataset) */}
        {viewMode !== 'kanban' && viewMode !== 'calendar' && viewMode !== 'map' && totalPages > 1 && (
          <div className="flex items-center justify-between pt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </Button>
            <span className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
            >
              Next
            </Button>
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
          onSuccess={handleUpdated}
        />
      )}

      {/* Delete Client Confirmation Modal */}
      <DeleteClientModal
        client={deleteTargetClient}
        open={deleteTargetClient !== null}
        onOpenChange={(open) => !open && setDeleteTargetClient(null)}
        onDeleted={(deletedId) => {
          handleDeleted(deletedId);
          window.dispatchEvent(new CustomEvent('client-updated'));
        }}
      />
    </>
  );
}
