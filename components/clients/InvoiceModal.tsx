'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  Edit2,
  Check,
  Share2,
  Plus,
  Trash2,
  Building2,
  Sparkles,
} from 'lucide-react';
import { Client, PaymentInstallment } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { openWhatsApp } from '@/lib/whatsapp';
import { formatDate } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

interface InvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: Client;
  installment?: PaymentInstallment | null;
}

interface InvoiceItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
}

export function InvoiceModal({
  open,
  onOpenChange,
  client,
  installment,
}: InvoiceModalProps) {
  const { user } = useAuth();
  const [docType, setDocType] = useState<'INVOICE' | 'QUOTATION'>('INVOICE');
  const [isEditing, setIsEditing] = useState(false);

  const buildLeadCol1 = (c?: Client) => {
    if (c?.requirements && c.requirements.length > 0) {
      return c.requirements.map((req) => ({
        title: req,
        desc: c.packageDetails || 'Included in booked package coverage',
      }));
    }
    return [
      {
        title: c?.packageDetails || 'Photography & Cinema Coverage',
        desc: c?.date ? `Scheduled for ${formatDate(c.date)}` : 'Full event coverage as agreed',
      },
    ];
  };

  const buildLeadCol2 = (c?: Client) => {
    if (c?.deliverables && c.deliverables.length > 0) {
      return c.deliverables.map((d) => ({
        title: d.title,
        desc: d.description || `Estimated delivery within ${d.targetDays} days`,
      }));
    }
    return [
      {
        title: c?.packageDetails || 'Curated Digital Deliverables',
        desc: 'High-resolution edited photos & films delivered via online gallery',
      },
    ];
  };

  const computePaidFromClient = (c?: Client, inst?: PaymentInstallment | null) => {
    if (inst) return inst.paidAmount ?? inst.amount ?? 0;
    if (c?.installments && c.installments.length > 0) {
      const paidSum = c.installments
        .filter((i) => i.status === 'paid')
        .reduce((s, i) => s + (i.paidAmount ?? i.amount ?? 0), 0);
      if (paidSum > 0) return paidSum;
    }
    return c?.advancePaid ?? 0;
  };

  const studioTitle = user?.studioName || user?.name || 'STUDIO PRODUCTIONS';
  const studioLoc = [user?.city, user?.phone, user?.email].filter(Boolean).join(' • ') || 'Studio Address';

  // Editable Company / Studio Information
  const [companyName, setCompanyName] = useState(studioTitle);
  const [companyAddress, setCompanyAddress] = useState(studioLoc);
  const [companyGstin, setCompanyGstin] = useState('TAX-ID-12345678');

  // Document Metadata
  const [invoiceNo, setInvoiceNo] = useState(() =>
    client?.clientId ? `INV-${client.clientId}` : `${Math.floor(100000 + Math.random() * 900000)}`
  );

  const [invoiceDate, setInvoiceDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  // Client & Event Details
  const [clientName, setClientName] = useState(() => client?.name || 'Client');
  const [clientPhone, setClientPhone] = useState(() => client?.phone || '');
  const [eventDate, setEventDate] = useState(() => client?.date || client?.dates?.[0] || '');
  const [venue, setVenue] = useState(
    () => [client?.location, client?.district].filter(Boolean).join(', ') || 'TBD'
  );

  // Deliverables / Scope Section
  const [scopeSectionTitle, setScopeSectionTitle] = useState('SERVICES & PACKAGE DELIVERABLES');
  const [col1Header, setCol1Header] = useState('Shoot Coverage & Requirements');
  const [col2Header, setCol2Header] = useState('Package Deliverables');
  const [col1Items, setCol1Items] = useState(() => buildLeadCol1(client));
  const [col2Items, setCol2Items] = useState(() => buildLeadCol2(client));

  // Commercial Line Items
  const [items, setItems] = useState<InvoiceItem[]>(() => [
    {
      id: '1',
      description:
        client?.packageDetails ||
        (client?.requirements?.length ? client.requirements.join(', ') : 'Photography & Cinema Package'),
      qty: 1,
      rate: client?.workPrice ?? 0,
    },
  ]);

  // Installment Details
  const [installmentName, setInstallmentName] = useState(
    () => installment?.name || 'Advance / Payments Received'
  );
  const [paidAmount, setPaidAmount] = useState<number>(() =>
    computePaidFromClient(client, installment)
  );
  const [paymentMode, setPaymentMode] = useState<string>(() => {
    const paidInst = client?.installments?.find((i) => i.status === 'paid');
    return (installment?.paymentMethod || paidInst?.paymentMethod || 'Bank Transfer / UPI').toUpperCase();
  });

  // Bank Details
  const [accountHolder, setAccountHolder] = useState(studioTitle);
  const [bankName, setBankName] = useState('Commercial Bank');
  const [accountNumber, setAccountNumber] = useState('123456789012');
  const [branchAndIfsc, setBranchAndIfsc] = useState('Main Branch & BANK0001234');

  const invoiceRef = useRef<HTMLDivElement>(null);

  // Sync studio details when user loads
  useEffect(() => {
    if (user) {
      const name = user.studioName || user.name || 'STUDIO PRODUCTIONS';
      const addr = [user.city, user.phone, user.email].filter(Boolean).join(' • ');
      setCompanyName(name);
      if (addr) setCompanyAddress(addr);
      setAccountHolder(name);
    }
  }, [user]);

  // Synchronize with passed client or installment
  useEffect(() => {
    if (client) {
      setInvoiceNo(client.clientId ? `INV-${client.clientId}` : `${Math.floor(100000 + Math.random() * 900000)}`);
      setClientName(client.name || 'Client');
      setClientPhone(client.phone || '');
      setEventDate(client.date || client.dates?.[0] || '');
      setVenue([client.location, client.district].filter(Boolean).join(', ') || 'TBD');
      setCol1Items(buildLeadCol1(client));
      setCol2Items(buildLeadCol2(client));
      setItems([
        {
          id: '1',
          description:
            client.packageDetails ||
            (client.requirements?.length ? client.requirements.join(', ') : 'Photography & Cinema Package'),
          qty: 1,
          rate: client.workPrice ?? 0,
        },
      ]);
    }
    if (installment) {
      setInstallmentName(installment.name);
      setPaidAmount(installment.paidAmount ?? installment.amount ?? 0);
      setPaymentMode((installment.paymentMethod || 'Bank Transfer / UPI').toUpperCase());
    } else if (client) {
      const paidInst = client.installments?.find((i) => i.status === 'paid');
      setInstallmentName(paidInst?.name || 'Advance / Payments Received');
      setPaidAmount(computePaidFromClient(client, null));
      setPaymentMode((paidInst?.paymentMethod || 'Bank Transfer / UPI').toUpperCase());
    }
  }, [client, installment]);

  // Calculations
  const grandTotal = items.reduce((sum, item) => sum + (item.qty * item.rate), 0);
  const balanceDue = Math.max(0, grandTotal - paidAmount);

  // Quick Reset to Lead & Studio Defaults
  const resetToStudioDefault = () => {
    setCompanyName(studioTitle);
    setCompanyAddress(studioLoc);
    setAccountHolder(studioTitle);
    setScopeSectionTitle('SERVICES & PACKAGE DELIVERABLES');
    setCol1Header('Shoot Coverage & Requirements');
    setCol2Header('Package Deliverables');
    setCol1Items(buildLeadCol1(client));
    setCol2Items(buildLeadCol2(client));
    toast.success('Reset to current lead & studio details');
  };

  // Add & Remove Commercial items
  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        description: 'Additional Service / Product',
        qty: 1,
        rate: 5000,
      },
    ]);
  };

  const removeItem = (id: string) => {
    if (items.length <= 1) {
      toast.error('Invoice must contain at least one line item');
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const updateItem = (id: string, field: keyof InvoiceItem, value: any) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // Direct-to-portal print / PDF engine — 100% reliable on iPhone (iOS Safari), Android & Desktop
  const handlePrint = async () => {
    const toastId = toast.loading('Preparing invoice for print / PDF...');
    try {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    } catch {
      // ignore
    } finally {
      toast.dismiss(toastId);
    }
    window.print();
  };

  // WhatsApp Share Handler
  const handleShareWhatsApp = () => {
    if (!clientPhone) {
      toast.error('Client phone number is missing');
      return;
    }
    const msg = `*${companyName}*\n${docType} No: ${invoiceNo}\nDate: ${invoiceDate}\n\n*Bill To:* ${clientName}\nEvent Date: ${eventDate}\nVenue: ${venue}\n\n*Total Amount:* ₹${grandTotal.toLocaleString('en-IN')}\n*Amount Paid (${installmentName}):* ₹${paidAmount.toLocaleString('en-IN')}\n*Remaining Balance:* ₹${balanceDue.toLocaleString('en-IN')}\n\n*Bank Details for Transfer:*\nBank: ${bankName}\nA/C No: ${accountNumber}\nIFSC: ${branchAndIfsc}\nA/C Name: ${accountHolder}\n\nThank you for choosing ${companyName}! 📸`;
    openWhatsApp(clientPhone, clientName, msg);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!w-[calc(100%-1rem)] sm:!w-full !max-w-4xl !max-h-[94dvh] !p-0 !flex !flex-col !overflow-hidden rounded-2xl shadow-2xl border border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#111317]">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-gray-100 dark:border-neutral-800 bg-gray-50/70 dark:bg-[#14171d] shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#111827] dark:text-white">
              Invoice & Quotation
            </span>
            <div className="flex items-center bg-gray-200/80 dark:bg-neutral-800 p-0.5 rounded-2xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setDocType('INVOICE')}
                className={`px-2.5 py-1 rounded-2xl transition-all cursor-pointer ${
                  docType === 'INVOICE'
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-xs'
                    : 'text-gray-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                }`}
              >
                Tax Invoice
              </button>
              <button
                type="button"
                onClick={() => setDocType('QUOTATION')}
                className={`px-2.5 py-1 rounded-2xl transition-all cursor-pointer ${
                  docType === 'QUOTATION'
                    ? 'bg-[#111827] dark:bg-white text-white dark:text-[#111827] shadow-xs'
                    : 'text-gray-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                }`}
              >
                Quotation
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-2xl border-gray-300 dark:border-neutral-700 cursor-pointer"
            >
              {isEditing ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Done Editing</span>
                </>
              ) : (
                <>
                  <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                  <span>Edit Name & Details</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShareWhatsApp}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-2xl border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>WhatsApp</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handlePrint}
              className="h-8 px-3 text-xs font-bold gap-1.5 rounded-2xl bg-[var(--primary)] hover:opacity-90 text-white shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Download PDF</span>
            </Button>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="p-1.5 rounded-2xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Edit Form Drawer if isEditing = true */}
        {isEditing && (
          <div className="p-4 sm:p-5 bg-gray-50 dark:bg-neutral-900/90 border-b border-gray-200 dark:border-neutral-800 space-y-4 max-h-72 overflow-y-auto modal-scroll">
            {/* Quick Reset Option */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200 dark:border-neutral-800">
              <span className="text-xs font-bold text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#111827] dark:text-white" />
                Studio Document Configuration
              </span>
              <button
                type="button"
                onClick={resetToStudioDefault}
                className="px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-2xl hover:border-gray-400 text-gray-700 dark:text-neutral-300 cursor-pointer"
              >
                Reset to Studio Defaults
              </button>
            </div>

            {/* Section 1: Company / Studio Information */}
            <div className="space-y-2">
              <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Building2 className="w-3 h-3 text-[#111827] dark:text-white" />
                1. Company / Studio Details (Update Name Here)
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Company / Studio Name</label>
                  <Input
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. STUDIO PRODUCTIONS or CREATIVE FILMS"
                    className="h-8 text-xs mt-0.5 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Address / Location</label>
                  <Input
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                    placeholder="Address, City, State"
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">GSTIN / Registration</label>
                  <Input
                    value={companyGstin}
                    onChange={(e) => setCompanyGstin(e.target.value)}
                    placeholder="GSTIN/UIN number"
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Client & Event Information */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-neutral-800">
              <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300">
                2. Client & Event Details
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Client / Bill To Name</label>
                  <Input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Phone</label>
                  <Input
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Document No</label>
                  <Input
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Document Date</label>
                  <DatePicker
                    value={invoiceDate}
                    onChange={setInvoiceDate}
                    placeholder="Document date"
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Event Date</label>
                  <DatePicker
                    value={eventDate}
                    onChange={setEventDate}
                    placeholder="Event date"
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10px] font-semibold text-gray-500">Venue / Location</label>
                  <Input
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Commercial Line Items */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300">
                  3. Commercial Line Items
                </h5>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                  className="h-6 text-[10px] px-2 gap-1 rounded-2xl"
                >
                  <Plus className="w-3 h-3" />
                  Add Item
                </Button>
              </div>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                    <div className="col-span-6">
                      <Input
                        value={item.description}
                        onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                        placeholder="Description / Service Name"
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        value={item.qty}
                        onChange={(e) => updateItem(item.id, 'qty', parseFloat(e.target.value) || 0)}
                        placeholder="Qty"
                        className="h-7 text-xs text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        value={item.rate}
                        onChange={(e) => updateItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                        placeholder="Rate (₹)"
                        className="h-7 text-xs text-right font-mono"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 4: Installment & Bank Details */}
            <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-neutral-800">
              <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-gray-700 dark:text-neutral-300">
                4. Payment Breakdown & Bank Details
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Installment Name</label>
                  <Input
                    value={installmentName}
                    onChange={(e) => setInstallmentName(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Amount Paid (₹)</label>
                  <Input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)}
                    className="h-8 text-xs mt-0.5 font-bold text-emerald-600"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Payment Mode</label>
                  <Input
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Account Holder</label>
                  <Input
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Bank Name</label>
                  <Input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="h-8 text-xs mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-gray-500">Account Number</label>
                  <Input
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-semibold text-gray-500">Branch & IFSC</label>
                  <Input
                    value={branchAndIfsc}
                    onChange={(e) => setBranchAndIfsc(e.target.value)}
                    className="h-8 text-xs mt-0.5 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Printable Canvas Container matching attached quotation layout */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100/60 dark:bg-neutral-950 flex justify-center modal-scroll">
          <InvoiceContent
            companyName={companyName}
            setIsEditing={setIsEditing}
            companyAddress={companyAddress}
            companyGstin={companyGstin}
            docType={docType}
            invoiceNo={invoiceNo}
            invoiceDate={invoiceDate}
            eventDate={eventDate}
            venue={venue}
            clientName={clientName}
            clientPhone={clientPhone}
            scopeSectionTitle={scopeSectionTitle}
            col1Header={col1Header}
            col2Header={col2Header}
            col1Items={col1Items}
            col2Items={col2Items}
            items={items}
            grandTotal={grandTotal}
            installmentName={installmentName}
            paymentMode={paymentMode}
            paidAmount={paidAmount}
            balanceDue={balanceDue}
            accountHolder={accountHolder}
            bankName={bankName}
            accountNumber={accountNumber}
            branchAndIfsc={branchAndIfsc}
            isPrint={false}
          />
        </div>
      </DialogContent>
    </Dialog>

    {/* Direct-to-body print container portal: renders cleanly on iPhone (iOS Safari), Android & Desktop */}
    {open &&
      typeof document !== 'undefined' &&
      createPortal(
        <div id="invoice-print-root" className="hidden print:block">
          <InvoiceContent
            companyName={companyName}
            setIsEditing={setIsEditing}
            companyAddress={companyAddress}
            companyGstin={companyGstin}
            docType={docType}
            invoiceNo={invoiceNo}
            invoiceDate={invoiceDate}
            eventDate={eventDate}
            venue={venue}
            clientName={clientName}
            clientPhone={clientPhone}
            scopeSectionTitle={scopeSectionTitle}
            col1Header={col1Header}
            col2Header={col2Header}
            col1Items={col1Items}
            col2Items={col2Items}
            items={items}
            grandTotal={grandTotal}
            installmentName={installmentName}
            paymentMode={paymentMode}
            paidAmount={paidAmount}
            balanceDue={balanceDue}
            accountHolder={accountHolder}
            bankName={bankName}
            accountNumber={accountNumber}
            branchAndIfsc={branchAndIfsc}
            isPrint={true}
          />
        </div>,
        document.body
      )}
    </>
  );
}

function InvoiceContent({
  companyName,
  setIsEditing,
  companyAddress,
  companyGstin,
  docType,
  invoiceNo,
  invoiceDate,
  eventDate,
  venue,
  clientName,
  clientPhone,
  scopeSectionTitle,
  col1Header,
  col2Header,
  col1Items,
  col2Items,
  items,
  grandTotal,
  installmentName,
  paymentMode,
  paidAmount,
  balanceDue,
  accountHolder,
  bankName,
  accountNumber,
  branchAndIfsc,
  isPrint = false,
}: any) {
  return (
    <div
      className={`w-full max-w-[760px] bg-white text-gray-900 ${
        isPrint ? 'p-8 space-y-6 mx-auto' : 'shadow-xl border border-gray-200/80 p-8 sm:p-10 space-y-6'
      } font-sans text-xs`}
      style={{ color: '#0f172a' }}
    >
      {/* Header: Company Details (Clean, no logo) */}
      <div className="flex items-start justify-between gap-6 pb-1">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight uppercase">
              {companyName}
            </h1>
            {!isPrint && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="no-print opacity-40 hover:opacity-100 transition-opacity p-1 text-gray-500 cursor-pointer"
                title="Click to edit company name"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-gray-600 font-medium leading-relaxed max-w-md">
            {companyAddress}
          </p>
          <p className="text-[11px] font-semibold text-gray-500 pt-0.5">
            GSTIN/UIN: {companyGstin}
          </p>
        </div>
      </div>

      {/* Document Title Banner */}
      <div className="bg-[#111827] text-white py-1.5 px-3 text-center rounded-xs shadow-xs">
        <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-widest">
          {docType === 'INVOICE' ? 'TAX INVOICE / PAYMENT RECEIPT' : 'QUOTATION'}
        </h2>
      </div>

      {/* 4-Box Metadata Table */}
      <div className="border border-gray-300 text-xs">
        <div className="grid grid-cols-2 divide-x divide-gray-300 border-b border-gray-300">
          <div className="p-2">
            <span className="font-bold text-gray-600">
              {docType === 'INVOICE' ? 'Invoice No:' : 'Quotation No:'}
            </span>{' '}
            <span className="font-semibold text-gray-900">{invoiceNo}</span>
          </div>
          <div className="p-2">
            <span className="font-bold text-gray-600">
              {docType === 'INVOICE' ? 'Invoice Date:' : 'Quotation Date:'}
            </span>{' '}
            <span className="font-semibold text-gray-900">{invoiceDate}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-gray-300">
          <div className="p-2">
            <span className="font-bold text-gray-600">Event Date:</span>{' '}
            <span className="font-semibold text-gray-900">
              {eventDate ? formatDate(eventDate) : 'TBD'}
            </span>
          </div>
          <div className="p-2">
            <span className="font-bold text-gray-600">Venue:</span>{' '}
            <span className="font-semibold text-gray-900">{venue}</span>
          </div>
        </div>
      </div>

      {/* BILL TO Banner */}
      <div className="space-y-1">
        <div className="bg-[#111827] text-white py-1 px-3 rounded-xs font-bold text-[11px] uppercase tracking-wider flex items-center justify-between">
          <span>BILL TO</span>
          {!isPrint && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="no-print opacity-60 hover:opacity-100 text-[10px] font-normal cursor-pointer"
            >
              Edit Name
            </button>
          )}
        </div>
        <div className="p-2.5 border border-gray-300 rounded-xs space-y-0.5">
          <p className="font-extrabold text-sm text-gray-900">{clientName}</p>
          {clientPhone && (
            <p className="text-gray-600 text-xs font-medium">Contact: {clientPhone}</p>
          )}
          <p className="text-gray-500 text-[11px]">Location / Destination: {venue}</p>
        </div>
      </div>

      {/* SERVICES / MENU SCOPE TABLE */}
      <div className="space-y-1">
        <div className="bg-[#111827] text-white py-1 px-3 rounded-xs font-bold text-[11px] uppercase tracking-wider text-center">
          {scopeSectionTitle}
        </div>
        <div className="border border-gray-300 text-xs">
          <div className="grid grid-cols-2 divide-x divide-gray-300 font-bold bg-gray-50 border-b border-gray-300 text-center py-1.5 uppercase text-[10px] tracking-wider text-gray-700">
            <div>{col1Header}</div>
            <div>{col2Header}</div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-gray-300 divide-y-0">
            <div className="p-3 space-y-2">
              {col1Items.map((item: any, idx: number) => (
                <div key={idx}>
                  <p className="font-bold text-gray-900 text-[11px]">{item.title}</p>
                  <p className="text-gray-500 text-[10px]">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="p-3 space-y-2">
              {col2Items.map((item: any, idx: number) => (
                <div key={idx}>
                  <p className="font-bold text-gray-900 text-[11px]">{item.title}</p>
                  <p className="text-gray-500 text-[10px]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Commercial Pricing Table */}
      <div className="border border-gray-300 text-xs">
        <div className="grid grid-cols-12 bg-gray-100 font-bold border-b border-gray-300 py-2 px-3 text-gray-700 uppercase text-[10px] tracking-wider">
          <div className="col-span-6">Description</div>
          <div className="col-span-2 text-center">Pax / Qty</div>
          <div className="col-span-2 text-right">Rate (Rs.)</div>
          <div className="col-span-2 text-right">Amount (Rs.)</div>
        </div>

        <div className="divide-y divide-gray-200">
          {items.map((item: any) => (
            <div key={item.id} className="grid grid-cols-12 py-2.5 px-3">
              <div className="col-span-6 font-semibold text-gray-900">
                {item.description}
              </div>
              <div className="col-span-2 text-center font-mono">{item.qty}</div>
              <div className="col-span-2 text-right font-mono">
                {item.rate.toLocaleString('en-IN')}.00
              </div>
              <div className="col-span-2 text-right font-mono font-bold">
                {(item.qty * item.rate).toLocaleString('en-IN')}.00
              </div>
            </div>
          ))}

          <div className="grid grid-cols-12 py-2 px-3 bg-gray-50/50">
            <div className="col-span-8 text-right font-bold text-gray-700">SUBTOTAL</div>
            <div className="col-span-4 text-right font-mono font-bold">
              ₹{grandTotal.toLocaleString('en-IN')}.00
            </div>
          </div>

          <div className="grid grid-cols-12 py-1.5 px-3">
            <div className="col-span-8 text-right font-medium text-gray-500">CGST (0%)</div>
            <div className="col-span-4 text-right font-mono text-gray-500">0.00</div>
          </div>

          <div className="grid grid-cols-12 py-1.5 px-3">
            <div className="col-span-8 text-right font-medium text-gray-500">SGST (0%)</div>
            <div className="col-span-4 text-right font-mono text-gray-500">0.00</div>
          </div>

          <div className="grid grid-cols-12 py-2 px-3 bg-gray-100 font-bold border-t border-gray-300 text-sm">
            <div className="col-span-8 text-right font-black uppercase text-gray-900">
              GRAND TOTAL
            </div>
            <div className="col-span-4 text-right font-mono font-black text-gray-900">
              ₹{grandTotal.toLocaleString('en-IN')}.00
            </div>
          </div>
        </div>
      </div>

      {/* Installment Payment Summary Box */}
      <div className="p-3.5 rounded-xs border border-gray-300 bg-gray-50 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold border-b border-gray-200 pb-1.5">
          <span className="uppercase text-gray-700">
            Payment Breakdown: {installmentName}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
            Mode: {paymentMode}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="text-[10px] text-gray-500 uppercase font-semibold">Total Package</span>
            <p className="font-mono font-bold text-gray-900">
              ₹{grandTotal.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <span className="text-[10px] text-emerald-700 uppercase font-bold">Amount Paid Received</span>
            <p className="font-mono font-extrabold text-emerald-800">
              ₹{paidAmount.toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <span className="text-[10px] text-amber-800 uppercase font-bold">Balance Remaining</span>
            <p className="font-mono font-extrabold text-amber-900">
              ₹{balanceDue.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {/* COMPANY'S BANK DETAILS TABLE */}
      <div className="space-y-1">
        <div className="bg-[#111827] text-white py-1 px-3 rounded-xs font-bold text-[11px] uppercase tracking-wider flex items-center justify-between">
          <span>COMPANY&apos;S BANK DETAILS</span>
          {!isPrint && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="no-print opacity-60 hover:opacity-100 text-[10px] font-normal cursor-pointer"
            >
              Edit Bank Info
            </button>
          )}
        </div>
        <div className="border border-gray-300 text-xs divide-y divide-gray-200">
          <div className="grid grid-cols-12 py-1.5 px-3">
            <div className="col-span-4 font-bold text-gray-600">Account Holder:</div>
            <div className="col-span-8 font-semibold text-gray-900 uppercase">
              {accountHolder}
            </div>
          </div>
          <div className="grid grid-cols-12 py-1.5 px-3">
            <div className="col-span-4 font-bold text-gray-600">Bank Name:</div>
            <div className="col-span-8 font-semibold text-gray-900">{bankName}</div>
          </div>
          <div className="grid grid-cols-12 py-1.5 px-3">
            <div className="col-span-4 font-bold text-gray-600">Account Number:</div>
            <div className="col-span-8 font-mono font-bold text-gray-900">
              {accountNumber}
            </div>
          </div>
          <div className="grid grid-cols-12 py-1.5 px-3">
            <div className="col-span-4 font-bold text-gray-600">Branch & IFSC Code:</div>
            <div className="col-span-8 font-mono font-semibold text-gray-900">
              {branchAndIfsc}
            </div>
          </div>
        </div>
      </div>

      {/* Authorized Signatory Footer */}
      <div className="pt-6 flex items-center justify-between text-gray-500 text-[11px]">
        <div>
          <p>Computer generated document, requires no physical signature.</p>
          <p className="text-[10px] text-gray-400">For inquiries, contact your production manager.</p>
        </div>
        <div className="text-right">
          <div className="h-9" />
          <p className="font-bold text-gray-900 uppercase text-xs">For {companyName}</p>
          <p className="text-[10px]">Authorized Signatory</p>
        </div>
      </div>
    </div>
  );
}
