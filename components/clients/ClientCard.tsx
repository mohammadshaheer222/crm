'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Phone,
  Calendar,
  MapPin,
  Copy,
  MoreVertical,
  MessageCircle,
  Trash2,
  Edit2,
  ExternalLink,
} from 'lucide-react';
import { Client, Status } from '@/types';
import { StatusBadge } from './StatusBadge';
import { getInitials, formatDate, timeAgo } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { openWhatsApp, formatStatusWhatsAppMessage } from '@/lib/whatsapp';
import { toast } from 'sonner';
import { ClientQuickEditModal, EditField } from './ClientQuickEditModal';
import { DeleteClientModal } from './DeleteClientModal';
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
        setClient(serverUpdated);
        onUpdated?.(serverUpdated);
        window.dispatchEvent(new CustomEvent('client-updated', { detail: serverUpdated }));
      } catch (err: unknown) {
        console.error('Failed to update status on card:', err);
        setClient(prevClient);
        onUpdated?.(prevClient);
        toast.error(`Could not move to "${newStatus.name}". Reverted.`);
      }
    }
  };

  const phoneDisplay = client.phone || 'No phone';
  const locationText = client.district || client.location;
  const subtitle = client.date
    ? formatDate(client.date)
    : client.createdAt
    ? timeAgo(client.createdAt)
    : 'New inquiry';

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
        className="rounded-[10px] border-0 bg-white dark:bg-[#14171d] p-4 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.05)] card-hover group flex flex-col justify-between gap-3 cursor-pointer select-none transition-all"
      >
        <div className="space-y-3">
          {/* Top Row: Avatar + Name + Date/Time + Three Dots Menu */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Avatar className="h-9 w-9 rounded-[10px] shrink-0">
                <AvatarImage src={client.avatarUrl || ''} alt={client.name || 'Lead'} className="rounded-[10px]" />
                <AvatarFallback className="rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 font-bold text-xs">
                  {client.name ? getInitials(client.name) : 'LD'}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1">
                {client.clientId && (
                  <span className="text-[10px] font-bold text-gray-400 dark:text-neutral-500 block">
                    {client.clientId}
                  </span>
                )}
                <h3 className="font-bold text-sm text-gray-900 dark:text-white transition-colors truncate">
                  {client.name || 'Unnamed Lead'}
                </h3>
                <p className="text-[11px] text-gray-400 dark:text-neutral-400 font-medium mt-0.5 flex items-center gap-1 truncate">
                  <Calendar className="w-3 h-3 shrink-0" />
                  <span className="truncate">{subtitle}</span>
                </p>
              </div>
            </div>

            {/* Three Dots Action Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  className="p-1 rounded-[10px] text-gray-400 hover:text-gray-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  title="Lead actions"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 rounded-[10px] border-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)]" onClick={(e) => e.stopPropagation()}>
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

          {/* Compact Info Box */}
          <div className="bg-gray-50/80 dark:bg-neutral-800/40 rounded-[10px] px-2.5 py-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2 text-gray-600 dark:text-neutral-300">
              <div className="flex items-center gap-2 min-w-0">
                <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate font-medium">{phoneDisplay}</span>
              </div>
              {client.phone && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard?.writeText(client.phone || '');
                      toast.success('Phone number copied');
                    }}
                    className="p-1 rounded-[10px] text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-white dark:hover:bg-neutral-700/60 transition-colors cursor-pointer"
                    title="Copy phone number"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleWhatsAppClick}
                    className="p-1 rounded-[10px] text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                    title="Message on WhatsApp"
                  >
                    <MessageCircle className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
            {locationText && (
              <div className="flex items-center gap-2 text-gray-500 dark:text-neutral-400">
                <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate">{locationText}</span>
              </div>
            )}
            {typeof client.workPrice === 'number' && client.workPrice > 0 && (
              <div className="flex items-center justify-between pt-1 border-t border-gray-200/50 dark:border-neutral-700/40">
                <span className="text-[11px] text-gray-400 font-medium">Rate</span>
                <span className="text-xs font-extrabold tabular-nums text-gray-800 dark:text-neutral-200">
                  ₹{client.workPrice.toLocaleString('en-IN')}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Row: Full-Width Status Selector */}
        <div className="pt-1">
          <StatusBadge
            status={client.status}
            size="sm"
            variant="tag"
            fullWidth
            statuses={statuses}
            onStatusChange={handleStatusChange}
          />
        </div>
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
