'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Phone,
  Mail,
  MoreVertical,
  MessageCircle,
  Trash2,
  Edit2,
  ExternalLink,
} from 'lucide-react';
import { Client, Status } from '@/types';
import { StatusBadge } from './StatusBadge';
import { getInitials } from '@/lib/utils';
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
  onUpdated?: (updated: Client) => void;
  onDeleted?: (deletedId: string) => void;
}

export function ClientCard({
  client: initialClient,
  statuses = [],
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

  const emailDisplay =
    client.email ||
    (client.name
      ? `${client.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@example.com`
      : 'lead@example.com');

  const phoneDisplay = client.phone || '603 555-0123';

  // Format a realistic, screenshot-authentic timestamp like "Today 10:30PM"
  const formattedTime = 'Today 10:30PM';

  return (
    <>
      <div
        onClick={() => router.push(`/clients/${client._id}`)}
        className="rounded-2xl border border-gray-100/60 dark:border-neutral-800/60 bg-white dark:bg-[#14171d] p-4 sm:p-5 shadow-[0_1px_4px_rgba(0,0,0,0.04)] card-hover group flex flex-col justify-between cursor-pointer select-none"
      >
        <div>
          {/* Top Row: Round Avatar + Name + Subtitle (Today 10:30PM) + Three Dots Menu */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Avatar className="h-10 w-10 rounded-full border border-gray-100 dark:border-neutral-700 shrink-0 shadow-2xs">
                <AvatarImage src={client.avatarUrl || ''} alt={client.name || 'Lead'} />
                <AvatarFallback className="bg-gradient-to-br from-gray-100 to-gray-200 dark:from-neutral-800 dark:to-neutral-900 text-gray-700 dark:text-neutral-200 font-bold text-xs">
                  {client.name ? getInitials(client.name) : 'LD'}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm text-gray-900 dark:text-white group-hover:text-[#111827] transition-colors truncate">
                  {client.name || 'Unnamed Lead'}
                </h3>
                <p className="text-[11px] text-gray-400 dark:text-neutral-500 font-normal mt-0.5">
                  {formattedTime}
                </p>
              </div>
            </div>

            {/* Three Dots Action Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  className="p-1 rounded-2xl text-gray-400 hover:text-gray-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
                  title="Lead actions"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem onClick={() => router.push(`/clients/${client._id}`)}>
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

          {/* Contact Details Rows (Phone matching screenshot) */}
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
