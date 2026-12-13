'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  AlertTriangle,
  MessageCircle,
  CheckCircle2,
  Calendar,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Client, PaymentInstallment, createDefaultInstallments } from '@/types';
import { openWhatsApp } from '@/lib/whatsapp';
import { notifyDataMutated, CRM_MUTATION_EVENT } from '@/lib/events';
import { toast } from 'sonner';

interface PendingPaymentItem {
  client: Client;
  installment: PaymentInstallment;
  isOverdue: boolean;
  daysDiff: number; // negative if overdue, positive if in future
}

// In-memory module cache for instant mount (0ms)
let memoryPaymentItems: PendingPaymentItem[] | null = null;

export function PaymentsDueWidget() {
  const [items, setItems] = useState<PendingPaymentItem[]>(memoryPaymentItems || []);
  const [loading, setLoading] = useState(!memoryPaymentItems);

  const fetchPendingPayments = async (silent = false) => {
    if (!silent && !memoryPaymentItems) {
      setLoading(true);
    }
    try {
      const res = await fetch('/api/clients?limit=60');
      const json = await res.json();
      if (!json.data) return;

      const clients: Client[] = json.data;
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      const collectedItems: PendingPaymentItem[] = [];

      clients.forEach((client) => {
        if (client.isArchived) return;
        const workPrice = client.workPrice || 0;
        if (workPrice === 0) return;

        const installments =
          client.installments && client.installments.length > 0
            ? client.installments
            : createDefaultInstallments(workPrice, client.advancePaid || 0);

        const shootDate = client.date ? new Date(client.date) : null;

        installments.forEach((inst) => {
          if (inst.status === 'paid') return;

          let isDueThisMonth = false;
          let daysDiff = 0;
          let isOverdue = false;

          if (shootDate && !isNaN(shootDate.getTime())) {
            const diffTime = shootDate.getTime() - now.getTime();
            daysDiff = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (
              (shootDate.getMonth() === currentMonth && shootDate.getFullYear() === currentYear) ||
              daysDiff < 0
            ) {
              isDueThisMonth = true;
            }
            if (daysDiff < 0) {
              isOverdue = true;
            }
          } else {
            if (inst.id === 'advance') {
              isDueThisMonth = true;
            }
          }

          if (isDueThisMonth || isOverdue) {
            collectedItems.push({
              client,
              installment: inst,
              isOverdue,
              daysDiff,
            });
          }
        });
      });

      collectedItems.sort((a, b) => a.daysDiff - b.daysDiff);
      memoryPaymentItems = collectedItems;
      setItems(collectedItems);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingPayments(Boolean(memoryPaymentItems));

    const handleMutation = () => {
      fetchPendingPayments(true);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(CRM_MUTATION_EVENT, handleMutation);
      return () => {
        window.removeEventListener(CRM_MUTATION_EVENT, handleMutation);
      };
    }
  }, []);

  const totalDueThisMonth = items.reduce((sum, item) => sum + item.installment.amount, 0);

  const handleSendReminder = (item: PendingPaymentItem) => {
    if (!item.client.phone) {
      toast.error('No phone number for this client');
      return;
    }
    const portalUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/portal/${item.client._id}`
        : undefined;

    const formattedDate = item.client.date
      ? new Date(item.client.date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        })
      : 'your shoot';

    const msg = `Hi ${item.client.name || 'there'}! 👋 Following up from our studio regarding the pending installment of *₹${item.installment.amount.toLocaleString(
      'en-IN'
    )}* for *${item.installment.name}* (Event Date: ${formattedDate}).\n\nView your booking summary & payment link:\n${portalUrl}`;

    openWhatsApp(item.client.phone, item.client.name, msg);
  };

  const handleQuickMarkPaid = async (item: PendingPaymentItem) => {
    try {
      const currentInsts =
        item.client.installments && item.client.installments.length > 0
          ? item.client.installments
          : createDefaultInstallments(item.client.workPrice || 0, item.client.advancePaid || 0);

      const updated = currentInsts.map((inst) => {
        if (inst.id === item.installment.id) {
          return {
            ...inst,
            status: 'paid' as const,
            paidAmount: inst.amount,
            paidAt: new Date().toISOString(),
          };
        }
        return inst;
      });

      const res = await fetch(`/api/clients/${item.client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ installments: updated }),
      });

      if (!res.ok) throw new Error('Update failed');

      toast.success(`Marked ₹${item.installment.amount.toLocaleString('en-IN')} as Paid ✅`);
      notifyDataMutated();
      fetchPendingPayments(true);
    } catch {
      toast.error('Failed to mark installment paid');
    }
  };

  if (loading) {
    return (
      <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] p-5">
        <div className="flex items-center gap-2">
          <IndianRupee className="w-4 h-4 text-[#111827] dark:text-white animate-pulse" />
          <p className="text-xs text-gray-400 font-medium">Checking pending collections...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] flex flex-col justify-between overflow-hidden p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-3 border-b border-gray-100 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center font-bold shrink-0">
            <IndianRupee className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              Pending Installments & Dues
            </h3>
            <p className="text-xs text-gray-400 font-medium">
              {items.length === 0
                ? 'All collections are up to date'
                : `${items.length} upcoming or overdue milestone installment${items.length === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        {totalDueThisMonth > 0 && (
          <div className="self-start sm:self-auto bg-amber-50 dark:bg-amber-950/40 px-3.5 py-1.5 rounded-[10px] border-none">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Total Outstanding
            </span>
            <p className="text-base sm:text-lg font-extrabold tabular-nums text-amber-900 dark:text-amber-200 leading-tight">
              ₹{totalDueThisMonth.toLocaleString('en-IN')}
            </p>
          </div>
        )}
      </div>

      <div className="flex-1">
        {items.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400 dark:text-neutral-500 space-y-1.5">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="font-bold text-gray-700 dark:text-neutral-300 text-sm">All Payments Cleared!</p>
            <p>No overdue or pending installments this month.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-neutral-800">
            {items.slice(0, 5).map((item, idx) => (
              <div
                key={`${item.client._id}-${item.installment.id}-${idx}`}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/80 dark:hover:bg-neutral-800/50 -mx-2 px-2.5 rounded-[10px] transition-all"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/clients?clientId=${item.client._id}`}
                      className="font-extrabold text-gray-900 dark:text-white text-sm hover:text-[#111827] transition-colors truncate"
                    >
                      {item.client.name || 'Unnamed Client'}
                    </Link>

                    {item.isOverdue ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white">
                        <AlertTriangle className="w-2.5 h-2.5 text-[#111827]" />
                        <span>Overdue</span>
                      </span>
                    ) : item.daysDiff === 0 ? (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        Due Today
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        In {item.daysDiff}d
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-gray-400 flex-wrap">
                    <span className="font-semibold text-gray-700 dark:text-neutral-300">
                      {item.installment.name}
                    </span>
                    {item.client.date && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-medium text-gray-500">
                          <Calendar className="w-3 h-3 text-[#111827]" />
                          <span>
                            {new Date(item.client.date).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Amount and Mobile Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                  <span className="text-base sm:text-lg font-extrabold tabular-nums text-gray-900 dark:text-white">
                    ₹{item.installment.amount.toLocaleString('en-IN')}
                  </span>

                  <div className="flex items-center gap-2">
                    {item.client.phone && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleSendReminder(item)}
                        className="h-8 text-xs text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 px-2.5 sm:px-3 rounded-[10px] gap-1.5 font-bold cursor-pointer"
                        title="Send WhatsApp payment reminder"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-xs">Remind</span>
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleQuickMarkPaid(item)}
                      className="h-8 text-xs bg-[var(--primary)] hover:opacity-90 text-white px-3 rounded-[10px] font-bold shadow-[0_8px_30px_rgb(0,0,0,0.02)] cursor-pointer gap-1"
                      title="Mark installment paid"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Paid</span>
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
