'use client';

import React, { useState, useEffect } from 'react';
import {
  IndianRupee,
  CheckCircle2,
  Clock,
  Receipt,
  Sparkles,
  Edit2,
  Check,
  X,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { Client, PaymentInstallment, createDefaultInstallments } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  openWhatsApp,
  formatPaymentReceiptWhatsAppMessage,
} from '@/lib/whatsapp';
import { InvoiceModal } from './InvoiceModal';
import { toast } from 'sonner';

interface PaymentInstallmentsCardProps {
  client: Client;
  onUpdate: (updatedInstallments: PaymentInstallment[]) => Promise<void>;
  readOnly?: boolean;
}

export function PaymentInstallmentsCard({
  client,
  onUpdate,
  readOnly = false,
}: PaymentInstallmentsCardProps) {
  const [installments, setInstallments] = useState<PaymentInstallment[]>(
    client.installments && client.installments.length > 0
      ? client.installments
      : createDefaultInstallments(client.workPrice || 0, client.advancePaid || 0)
  );

  // Sync state when client changes
  useEffect(() => {
    if (client.installments && client.installments.length > 0) {
      setInstallments(client.installments);
    } else {
      setInstallments(createDefaultInstallments(client.workPrice || 0, client.advancePaid || 0));
    }
  }, [client.installments, client.workPrice, client.advancePaid]);

  // Payment Recording Modal
  const [markingPaidId, setMarkingPaidId] = useState<string | null>(null);
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cash' | 'bank-transfer' | 'cheque'>('upi');
  const [saving, setSaving] = useState(false);

  // Add / Edit Stage Modal
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [stageNameInput, setStageNameInput] = useState('');
  const [stageAmountInput, setStageAmountInput] = useState('');
  const [stageDueDateInput, setStageDueDateInput] = useState('');

  // Invoice Modal State
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [activeInvoiceInstallment, setActiveInvoiceInstallment] = useState<PaymentInstallment | null>(null);

  const workPrice = client.workPrice || 0;
  const totalCollected = installments.reduce((sum, inst) => {
    return sum + (inst.status === 'paid' ? (inst.paidAmount || inst.amount || 0) : (inst.paidAmount || 0));
  }, 0);
  const remainingBalance = Math.max(0, workPrice - totalCollected);
  const percentCollected = workPrice > 0 ? Math.min(100, Math.round((totalCollected / workPrice) * 100)) : 0;

  const handleOpenMarkPaid = (inst: PaymentInstallment) => {
    setMarkingPaidId(inst.id);
    setPaidAmountInput(String(inst.amount));
    setPaymentMethod((inst.paymentMethod as 'upi' | 'cash' | 'bank-transfer' | 'cheque') || 'upi');
  };

  const handleConfirmMarkPaid = async () => {
    if (!markingPaidId) return;
    const numericPaid = parseFloat(paidAmountInput) || 0;
    const updated = installments.map((inst) => {
      if (inst.id === markingPaidId) {
        return {
          ...inst,
          status: 'paid' as const,
          paidAmount: numericPaid,
          paidAt: new Date().toISOString(),
          paymentMethod,
        };
      }
      return inst;
    });

    setInstallments(updated);
    setMarkingPaidId(null);
    setSaving(true);
    try {
      await onUpdate(updated);
      toast.success('Installment marked as Paid ✅');
    } catch {
      toast.error('Failed to update installment');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePending = async (instId: string) => {
    const updated = installments.map((inst) => {
      if (inst.id === instId) {
        return {
          ...inst,
          status: 'pending' as const,
          paidAmount: 0,
          paidAt: undefined,
        };
      }
      return inst;
    });

    setInstallments(updated);
    setSaving(true);
    try {
      await onUpdate(updated);
      toast.success('Installment reverted to Pending');
    } catch {
      toast.error('Failed to update installment');
    } finally {
      setSaving(false);
    }
  };

  // Open modal to add a new installment stage
  const handleOpenAddStage = () => {
    setEditingStageId(null);
    setStageNameInput('');
    setStageAmountInput(String(Math.max(0, remainingBalance)));
    setStageDueDateInput('');
    setStageModalOpen(true);
  };

  // Open modal to edit existing installment stage
  const handleOpenEditStage = (inst: PaymentInstallment) => {
    setEditingStageId(inst.id);
    setStageNameInput(inst.name);
    setStageAmountInput(String(inst.amount));
    setStageDueDateInput(inst.dueDate || '');
    setStageModalOpen(true);
  };

  // Save new or edited installment stage
  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageNameInput.trim()) return;
    const numericAmount = parseFloat(stageAmountInput) || 0;
    const calculatedPercentage = workPrice > 0 ? Math.round((numericAmount / workPrice) * 100) : 0;

    let updated: PaymentInstallment[];
    if (editingStageId) {
      updated = installments.map((inst) =>
        inst.id === editingStageId
          ? {
              ...inst,
              name: stageNameInput.trim(),
              amount: numericAmount,
              percentage: calculatedPercentage,
              dueDate: stageDueDateInput.trim() || undefined,
            }
          : inst
      );
    } else {
      const newInst: PaymentInstallment = {
        id: `inst-${Date.now()}`,
        name: stageNameInput.trim(),
        amount: numericAmount,
        percentage: calculatedPercentage,
        dueDate: stageDueDateInput.trim() || 'Custom Timing',
        status: 'pending',
      };
      updated = [...installments, newInst];
    }

    setInstallments(updated);
    setStageModalOpen(false);
    setSaving(true);
    try {
      await onUpdate(updated);
      toast.success(editingStageId ? 'Installment updated' : 'Installment added');
    } catch {
      toast.error('Failed to save installment schedule');
    } finally {
      setSaving(false);
    }
  };

  // Delete an installment stage
  const handleDeleteStage = async (id: string) => {
    const updated = installments.filter((inst) => inst.id !== id);
    setInstallments(updated);
    setSaving(true);
    try {
      await onUpdate(updated);
      toast.success('Installment removed');
    } catch {
      toast.error('Failed to remove installment');
    } finally {
      setSaving(false);
    }
  };

  // Reset to default 3-tier schedule
  const handleResetSchedule = async () => {
    const defaults = createDefaultInstallments(workPrice, client.advancePaid || 0);
    setInstallments(defaults);
    setSaving(true);
    try {
      await onUpdate(defaults);
      toast.success('Reset to standard 3-stage schedule');
    } catch {
      toast.error('Failed to reset schedule');
    } finally {
      setSaving(false);
    }
  };

  // Send WhatsApp Receipt
  const handleSendReceipt = (inst: PaymentInstallment) => {
    if (!client.phone) {
      toast.error('No phone number saved for this client.');
      return;
    }
    const portalUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/portal/${client._id}`
        : undefined;

    const message = formatPaymentReceiptWhatsAppMessage({
      name: client.name,
      stageName: inst.name,
      amountPaid: inst.paidAmount || inst.amount,
      paymentMethod: inst.paymentMethod || 'UPI',
      remainingBalance,
      portalUrl,
    });

    openWhatsApp(client.phone, client.name, message);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner: Financial Summary & Schedule Controls */}
      <div className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs space-y-4 border-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white">
                <IndianRupee className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Payment Installment Schedule
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Structured milestone installments with receipts and collection tracking.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <span className="px-3 py-1.5 rounded-2xl bg-emerald-50 text-emerald-800 text-xs font-semibold">
              Collected: <strong className="font-mono text-sm ml-1">₹{totalCollected.toLocaleString('en-IN')}</strong>
            </span>
            <span className="px-3 py-1.5 rounded-2xl bg-amber-50 text-amber-900 text-xs font-semibold">
              Balance: <strong className="font-mono text-sm ml-1">₹{remainingBalance.toLocaleString('en-IN')}</strong>
            </span>

            {!readOnly && (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleOpenAddStage}
                  className="h-8 text-xs font-semibold bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  <span>Add Stage</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveInvoiceInstallment(null);
                    setInvoiceModalOpen(true);
                  }}
                  className="h-8 text-xs font-semibold gap-1 text-gray-700 dark:text-neutral-300 border-gray-200 dark:border-neutral-700 hover:bg-gray-100 rounded-2xl cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Invoice</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetSchedule}
                  className="h-8 px-2.5 text-xs text-gray-500 hover:text-gray-800 rounded-2xl border-gray-200 cursor-pointer"
                  title="Reset to standard 3-tier milestone split"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-gray-600 font-medium">
            <span>Payment Collected ({percentCollected}%)</span>
            <span className="font-mono font-bold text-gray-900">
              ₹{totalCollected.toLocaleString('en-IN')} / ₹{workPrice.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-neutral-800 rounded-full h-2.5 overflow-hidden">
            <div
              className="h-2.5 rounded-full transition-all duration-500 bg-[var(--primary)]"
              style={{ width: `${percentCollected}%` }}
            />
          </div>
        </div>
      </div>

      {/* Milestone Installment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {installments.map((inst, index) => {
          const isPaid = inst.status === 'paid';

          return (
            <div
              key={inst.id}
              className={`p-5 rounded-2xl flex flex-col justify-between transition-all shadow-xs border-none ${
                isPaid
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 ring-1 ring-emerald-200 dark:ring-emerald-900/50'
                  : 'bg-white dark:bg-[#14171d]'
              }`}
            >
              <div className="space-y-3">
                {/* Header: Stage badge & Status Flag */}
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Stage {index + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        isPaid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isPaid ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Paid ✅</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>Due ⏳</span>
                        </>
                      )}
                    </span>

                    {!readOnly && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditStage(inst)}
                          className="p-1 text-gray-400 hover:text-gray-700 rounded-2xl hover:bg-gray-100 transition-colors cursor-pointer"
                          title="Edit stage details"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        {installments.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteStage(inst.id)}
                            className="p-1 text-gray-400 hover:text-red-600 rounded-2xl hover:bg-red-50 transition-colors cursor-pointer"
                            title="Delete stage"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Title & Timing */}
                <div>
                  <h4 className="font-extrabold text-gray-900 dark:text-white text-sm">{inst.name}</h4>
                  <p className="text-xs text-gray-400 mt-0.5">{inst.dueDate || 'Milestone timing'}</p>
                </div>

                {/* Amount Display */}
                <div className="pt-1">
                  <p className="text-2xl font-black font-mono text-gray-900 dark:text-white">
                    ₹{inst.amount.toLocaleString('en-IN')}
                  </p>
                  {isPaid && inst.paidAmount && (
                    <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                      Received: ₹{inst.paidAmount.toLocaleString('en-IN')}
                    </p>
                  )}
                </div>
              </div>

              {/* Actions row: Mark Paid & Send Receipt (Reminder button removed as requested) */}
              {!readOnly && (
                <div className="pt-4 border-t border-gray-100 dark:border-neutral-800 mt-4 flex items-center justify-between gap-2">
                  {isPaid ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleTogglePending(inst.id)}
                          className="h-8 text-xs text-gray-500 hover:text-gray-800 rounded-2xl cursor-pointer"
                        >
                          Undo
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setActiveInvoiceInstallment(inst);
                            setInvoiceModalOpen(true);
                          }}
                          className="h-8 text-xs font-semibold gap-1 text-gray-700 dark:text-neutral-300 border-gray-200 dark:border-neutral-700 hover:bg-gray-100 rounded-2xl cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </Button>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSendReceipt(inst)}
                        className="h-8 text-xs bg-[var(--primary)] hover:opacity-90 text-white gap-1 px-3 rounded-2xl font-semibold shadow-xs cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Send WhatsApp</span>
                      </Button>
                    </>
                  ) : (
                    <div className="flex items-center gap-1.5 w-full">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleOpenMarkPaid(inst)}
                        className="h-8 text-xs bg-[var(--primary)] hover:opacity-90 text-white px-3 font-semibold rounded-2xl flex-1 justify-center shadow-xs cursor-pointer"
                      >
                        Mark Paid ✅
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveInvoiceInstallment(inst);
                          setInvoiceModalOpen(true);
                        }}
                        className="h-8 text-xs font-semibold gap-1 text-gray-700 dark:text-neutral-300 border-gray-200 dark:border-neutral-700 hover:bg-gray-100 rounded-2xl cursor-pointer shrink-0"
                        title="Generate Quotation / Invoice"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Record Payment Modal */}
      <Dialog open={!!markingPaidId} onOpenChange={(open) => !open && setMarkingPaidId(null)}>
        <DialogContent className="max-w-xl rounded-2xl font-sans p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-gray-900">
              Record Payment Received
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-semibold text-gray-700">
                Amount Received (₹)
              </label>
              <Input
                type="number"
                value={paidAmountInput}
                onChange={(e) => setPaidAmountInput(e.target.value)}
                className="mt-1 font-mono text-base font-bold rounded-2xl h-9"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-700 mb-1.5 block">
                Payment Method
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['upi', 'cash', 'bank-transfer', 'cheque'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 px-1 rounded-2xl text-xs font-semibold uppercase border transition-all text-center cursor-pointer ${
                      paymentMethod === method
                        ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {method === 'bank-transfer' ? 'Bank' : method}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMarkingPaidId(null)}
              className="text-xs rounded-2xl"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmMarkPaid}
              disabled={saving}
              className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl"
            >
              Confirm Received ✅
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Installment Stage Modal */}
      <Dialog open={stageModalOpen} onOpenChange={setStageModalOpen}>
        <DialogContent className="max-w-xl rounded-2xl font-sans p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-gray-900">
              {editingStageId ? 'Edit Installment Stage' : 'Add Installment Stage'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveStage} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Stage Name</label>
              <Input
                value={stageNameInput}
                onChange={(e) => setStageNameInput(e.target.value)}
                placeholder="e.g. Advance Booking, Shoot Day, Final Delivery"
                className="h-9 text-xs rounded-2xl"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Amount (₹)</label>
              <Input
                type="number"
                value={stageAmountInput}
                onChange={(e) => setStageAmountInput(e.target.value)}
                placeholder="0"
                className="h-9 text-xs font-mono font-bold rounded-2xl"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">Due Timing / Description</label>
              <Input
                value={stageDueDateInput}
                onChange={(e) => setStageDueDateInput(e.target.value)}
                placeholder="e.g. Paid at time of booking confirmation"
                className="h-9 text-xs rounded-2xl"
              />
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStageModalOpen(false)}
                className="text-xs rounded-2xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="text-xs bg-[var(--primary)] hover:opacity-90 text-white font-semibold rounded-2xl"
              >
                {editingStageId ? 'Save Changes' : 'Add Stage'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Official Tax Invoice & Payment Receipt Modal */}
      <InvoiceModal
        open={invoiceModalOpen}
        onOpenChange={setInvoiceModalOpen}
        client={client}
        installment={activeInvoiceInstallment}
      />
    </div>
  );
}
