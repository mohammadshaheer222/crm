'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Copy,
  MapPin,
  MoreVertical,
  MessageCircle,
  Trash2,
  Edit2,
  ExternalLink,
} from 'lucide-react';
import { Client, Status } from '@/types';
import { StatusBadge } from './StatusBadge';
import { formatShortDate } from '@/lib/utils';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';
import { ClientQuickEditModal, EditField } from './ClientQuickEditModal';
import { DeleteClientModal } from './DeleteClientModal';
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

interface ClientCardProps {
  client: Client;
  statuses?: Status[];
  onSelectClient?: (client: Client) => void;
  onUpdated?: (updated: Client) => void;
  onDeleted?: (deletedId: string) => void;
}

export function ClientCard({
  client: initialClient,
  statuses = [],
  onSelectClient,
  onUpdated,
  onDeleted,
}: ClientCardProps) {
  const router = useRouter();
  const [client, setClient] = useState<Client>(initialClient);
  const [editField, setEditField] = useState<EditField | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  useEffect(() => {
    setClient(initialClient);
  }, [initialClient]);

  const handleWhatsAppClick = (e: React.MouseEvent) => {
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

  const openEdit = (e: React.MouseEvent, field: EditField) => {
    e.preventDefault();
    e.stopPropagation();
    setEditField(field);
  };

  const handleStatusChange = async (newStatus: Status) => {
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

    setClient(updatedClient);
    onUpdated?.(updatedClient);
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
        setClient(serverUpdated);
        onUpdated?.(serverUpdated);
        notifyDataMutated();
        window.dispatchEvent(new CustomEvent('client-updated', { detail: serverUpdated }));
      } catch (err: unknown) {
        console.error('Failed to update status on card:', err);
        setClient(prevClient);
        onUpdated?.(prevClient);
        toast.error(`Could not move to "${newStatus.name}". Reverted.`);
      }
    }
  };

  const isFollowUpOverdue = isFollowUpDue(client);
  const shortDate = client.createdAt ? formatShortDate(client.createdAt) : '';
  const hasName = Boolean(client.name && client.name.trim());
  const locationText = Array.from(
    new Set([client.location?.trim(), client.district?.trim()].filter(Boolean))
  ).join(', ');

  return (
    <>
      <div
        onClick={() => {
          if (onSelectClient) {
            onSelectClient(client);
          } else {
            router.push(`/clients?clientId=${client._id}`);
          }
        }}
        className={`rounded-[12px] bg-white dark:bg-[#14171d] p-4 shadow-[0_2px_10px_rgb(0,0,0,0.03)] hover:shadow-md card-hover group flex flex-col justify-between gap-3.5 cursor-pointer select-none transition-all ${
          isFollowUpOverdue
            ? 'border border-red-500/45 dark:border-red-500/40'
            : 'border border-gray-200/80 dark:border-neutral-800'
        }`}
      >
        <div className="space-y-2.5">
          {/* Top Row: Lead ID + Copy ID | Date + Menu */}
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
                  <DropdownMenuItem onClick={(e) => openEdit(e as any, 'all')}>
                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                    <span>Edit Details</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => openEdit(e as any, 'date')}>
                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                    <span>Edit Shoot Date</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => openEdit(e as any, 'phone')}>
                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                    <span>Edit Phone</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => openEdit(e as any, 'price')}>
                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                    <span>Edit Shoot Rate</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => openEdit(e as any, 'status')}>
                    <Edit2 className="w-3.5 h-3.5 mr-2 text-gray-500" />
                    <span>Change Status</span>
                  </DropdownMenuItem>
                  {client.phone && (
                    <DropdownMenuItem onClick={handleWhatsAppClick}>
                      <MessageCircle className="w-3.5 h-3.5 mr-2 text-emerald-600" />
                      <span>WhatsApp</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setDeleteModalOpen(true)}
                    className="text-red-600 focus:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-2" />
                    <span>Delete</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Client Name & Phone */}
          {hasName ? (
            <div className="space-y-1.5">
              <h3 className="font-bold text-[13.5px] leading-snug text-gray-900 dark:text-white truncate">
                {client.name}
              </h3>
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
              <h3 className="font-bold text-[13.5px] leading-snug text-gray-900 dark:text-white tabular-nums truncate">
                {client.phone || 'Unnamed Lead'}
              </h3>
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

          {/* Follow-up Pill */}
          <FollowUpCardBanner client={client} />
        </div>

        {/* Footer: Full-Width Status Selector */}
        <StatusBadge
          status={client.status}
          size="sm"
          variant="subtle"
          showDot
          fullWidth
          statuses={statuses}
          onStatusChange={handleStatusChange}
        />
      </div>

      {/* Edit Modal */}
      {editField && (
        <ClientQuickEditModal
          client={client}
          field={editField}
          statuses={statuses}
          open={!!editField}
          onOpenChange={(open) => !open && setEditField(null)}
          onSuccess={(updated) => {
            setClient(updated);
            onUpdated?.(updated);
          }}
        />
      )}

      {/* Delete Modal */}
      <DeleteClientModal
        client={deleteModalOpen ? client : null}
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        onDeleted={(deletedId) => {
          onDeleted?.(deletedId);
        }}
      />
    </>
  );
}
