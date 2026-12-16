'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';
import { Client, Status } from '@/types';
import { Check, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { notifyStageChange } from '@/lib/sound';
import { formatDate } from '@/lib/utils';
import { ALL_DISTRICT_OPTIONS } from '@/lib/geoTracking';

export type EditField = 'name' | 'phone' | 'date' | 'status' | 'price' | 'location' | 'all';

interface ClientQuickEditModalProps {
  client: Client | null;
  field: EditField | null;
  statuses?: Status[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: Client) => void;
}

const FIELD_LABEL: Record<EditField, string> = {
  name: 'Name',
  phone: 'Phone',
  date: 'Event Date',
  status: 'Status',
  price: 'Work Price & Payment',
  location: 'District & Manual Location',
  all: 'Client & Booking Details',
};

export function ClientQuickEditModal({
  client,
  field,
  statuses = [],
  open,
  onOpenChange,
  onSuccess,
}: ClientQuickEditModalProps) {
  const [value, setValue] = useState('');
  const [phoneVal, setPhoneVal] = useState('');
  const [eventDays, setEventDays] = useState<Array<{ date: string; program: string }>>([
    { date: '', program: '' },
  ]);
  const [district, setDistrict] = useState('');
  const [locationVal, setLocationVal] = useState('');
  const [selectedStatusId, setSelectedStatusId] = useState('');
  const [workPrice, setWorkPrice] = useState('0');
  const [advancePaid, setAdvancePaid] = useState('0');
  const [paymentStatus, setPaymentStatus] = useState<'unpaid' | 'advance-received' | 'partially-paid' | 'fully-paid'>('unpaid');
  const [loading, setLoading] = useState(false);

  const initEventDays = (c: Client): Array<{ date: string; program: string }> => {
    if (Array.isArray(c.eventPrograms) && c.eventPrograms.length > 0) {
      return c.eventPrograms.map((ep) => ({
        date: ep.date || '',
        program: ep.program || '',
      }));
    }
    if (Array.isArray(c.dates) && c.dates.length > 0) {
      return c.dates.map((d) => ({ date: d || '', program: '' }));
    }
    if (c.date) {
      return [{ date: c.date, program: '' }];
    }
    return [{ date: '', program: '' }];
  };

  useEffect(() => {
    if (!client || !field) return;
    if (field === 'name') setValue(client.name || '');
    if (field === 'phone') setValue(client.phone || '');
    if (field === 'date') setEventDays(initEventDays(client));
    if (field === 'status') {
      const currentId = typeof client.status === 'object' ? client.status._id : client.status;
      setSelectedStatusId(currentId || '');
    }
    if (field === 'price') {
      setWorkPrice(String(client.workPrice || 0));
      setAdvancePaid(String(client.advancePaid || 0));
      setPaymentStatus(client.paymentStatus || (client.advancePaid && client.advancePaid > 0 ? 'advance-received' : 'unpaid'));
    }
    if (field === 'location') {
      setDistrict(client.district || '');
      setValue(client.location || '');
    }
    if (field === 'all') {
      setValue(client.name || '');
      setPhoneVal(client.phone || '');
      setEventDays(initEventDays(client));
      setDistrict(client.district || '');
      setLocationVal(client.location || '');
      setWorkPrice(String(client.workPrice || 0));
      setAdvancePaid(String(client.advancePaid || 0));
      setPaymentStatus(client.paymentStatus || (client.advancePaid && client.advancePaid > 0 ? 'advance-received' : 'unpaid'));
    }
  }, [client, field, open]);

  const handleSave = async () => {
    if (!client || !field) return;
    setLoading(true);

    const body: Record<string, unknown> = {};
    if (field === 'name') body.name = value.trim();
    if (field === 'phone') body.phone = value.trim();
    if (field === 'date') {
      const cleaned = eventDays
        .map((ep) => ({ date: ep.date.trim(), program: ep.program.trim() }))
        .filter((ep) => Boolean(ep.date));
      if (cleaned.length === 0) {
        toast.error('Event date is required');
        setLoading(false);
        return;
      }
      body.date = cleaned[0].date;
      body.dates = cleaned.map((ep) => ep.date);
      body.eventPrograms = cleaned;
    }
    if (field === 'all') {
      if (!phoneVal.trim()) {
        toast.error('Phone / WhatsApp number is required');
        setLoading(false);
        return;
      }
      const cleaned = eventDays
        .map((ep) => ({ date: ep.date.trim(), program: ep.program.trim() }))
        .filter((ep) => Boolean(ep.date));
      if (cleaned.length === 0) {
        toast.error('Event date is required');
        setLoading(false);
        return;
      }
      const p = parseFloat(workPrice) || 0;
      const a = parseFloat(advancePaid) || 0;
      let st = paymentStatus;
      if (a > 0 && p > 0 && a >= p) st = 'fully-paid';
      else if (a > 0 && p > 0 && a < p && st === 'unpaid') st = 'advance-received';
      body.name = value.trim();
      body.phone = phoneVal.trim();
      body.date = cleaned[0].date;
      body.dates = cleaned.map((ep) => ep.date);
      body.eventPrograms = cleaned;
      body.district = district.trim() || undefined;
      body.location = locationVal.trim() || undefined;
      body.workPrice = p;
      body.advancePaid = a;
      body.paymentStatus = st;
    }
    if (field === 'status') body.statusId = selectedStatusId;
    if (field === 'location') {
      body.district = district.trim() || undefined;
      body.location = value.trim() || undefined;
    }
    if (field === 'price') {
      body.workPrice = parseFloat(workPrice) || 0;
      body.advancePaid = parseFloat(advancePaid) || 0;
      body.paymentStatus = paymentStatus;
    }

    try {
      const res = await fetch(`/api/clients/${client._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Update failed');
      const { data } = await res.json();
      if (field === 'status') {
        const st = statuses.find((s) => s._id === selectedStatusId);
        notifyStageChange(client.name || client.phone, st?.name || 'Updated');
      } else {
        toast.success(`${FIELD_LABEL[field]} updated`);
      }
      onSuccess(data);
      onOpenChange(false);
    } catch {
      toast.error('Could not save. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!field || !client) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-6">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-gray-900">
            Edit {FIELD_LABEL[field]}
          </DialogTitle>
          <p className="text-xs text-gray-400 mt-0.5">{client.name || 'Unnamed Client'}</p>
        </DialogHeader>

        <div className="py-2 space-y-3">
          {/* NAME */}
          {field === 'name' && (
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Client name"
              onKeyDown={(e) => e.key === 'Enter' && !loading && handleSave()}
            />
          )}

          {/* PHONE */}
          {field === 'phone' && (
            <Input
              autoFocus
              type="tel"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="+1 555 0123"
              onKeyDown={(e) => e.key === 'Enter' && !loading && handleSave()}
              className="font-mono"
            />
          )}

          {/* DATE & PROGRAM */}
          {field === 'date' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-gray-700">Event Date &amp; Program</Label>
                <button
                  type="button"
                  onClick={() => setEventDays((prev) => [...prev, { date: '', program: '' }])}
                  className="text-[11px] font-semibold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Day</span>
                </button>
              </div>
              {eventDays.map((ep, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                  <DatePicker
                    value={ep.date}
                    onChange={(val) =>
                      setEventDays((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, date: val } : item))
                      )
                    }
                    placeholder="Pick event date"
                  />
                  <Input
                    value={ep.program}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEventDays((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, program: val } : item))
                      );
                    }}
                    placeholder="Program (e.g. Wedding, Haldi)"
                  />
                  {eventDays.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setEventDays((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-9 w-9 rounded-[8px] border border-gray-200 dark:border-neutral-700 text-gray-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                      title="Remove day"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* WORK PRICE & PAYMENT */}
          {field === 'price' && (
            <div className="space-y-3">
              <div>
                <Label>Confirmed Work Price (₹)</Label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                  <Input
                    autoFocus
                    type="number"
                    value={workPrice}
                    onChange={(e) => setWorkPrice(e.target.value)}
                    placeholder="Total amount"
                    className="pl-7 font-semibold"
                  />
                </div>
              </div>

              <div>
                <Label>Advance Received (₹)</Label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                  <Input
                    type="number"
                    value={advancePaid}
                    onChange={(e) => {
                      setAdvancePaid(e.target.value);
                      const adv = parseFloat(e.target.value) || 0;
                      const tot = parseFloat(workPrice) || 0;
                      if (adv > 0 && tot > 0 && adv >= tot) {
                        setPaymentStatus('fully-paid');
                      } else if (adv > 0) {
                        setPaymentStatus('advance-received');
                      }
                    }}
                    placeholder="Advance paid"
                    className="pl-7 font-semibold"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-medium text-gray-700 mb-1.5 block">Payment Status</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { key: 'unpaid', label: 'Unpaid', color: 'text-gray-600 dark:text-neutral-300 bg-gray-50 dark:bg-neutral-800 border-gray-200 dark:border-neutral-700' },
                    { key: 'advance-received', label: 'Advance Paid', color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/50' },
                    { key: 'partially-paid', label: 'Partially Paid', color: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/50' },
                    { key: 'fully-paid', label: 'Fully Paid ✅', color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/50' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() =>
                        setPaymentStatus(
                          p.key as
                            | 'unpaid'
                            | 'advance-received'
                            | 'partially-paid'
                            | 'fully-paid'
                        )
                      }
                      className={`py-1.5 px-2 rounded-2xl text-xs font-medium border text-center transition-all ${
                        paymentStatus === p.key
                          ? 'border-[#111827] bg-[#111827]/10 text-[#111827] font-semibold ring-1 ring-[#111827]'
                          : `${p.color} hover:opacity-80`
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STATUS */}
          {field === 'status' && (
            <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto modal-scroll">
              {statuses.map((s) => {
                const isSelected = selectedStatusId === s._id;
                return (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => setSelectedStatusId(s._id)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-[#111827] bg-[#111827]/5 ring-1 ring-[#111827]'
                        : 'border-gray-100 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-800/60 hover:bg-gray-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="text-sm text-gray-800 dark:text-neutral-200 flex-1">{s.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#111827] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* LOCATION & DISTRICT */}
          {field === 'location' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>District / Region</Label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-9 text-xs font-medium bg-gray-100/80 dark:bg-neutral-800/80 rounded-[8px] border border-gray-200 dark:border-neutral-700 px-3 text-gray-900 dark:text-white focus:outline-none focus:bg-gray-50 dark:focus:bg-neutral-800 focus:border-gray-400 dark:focus:border-neutral-500 transition-colors"
                >
                  <option value="">Select District (Kerala & India)...</option>
                  <optgroup label="🌴 Kerala Districts">
                    {ALL_DISTRICT_OPTIONS.filter((d) => d.region === 'Kerala').map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="🇮🇳 Other States & Destinations">
                    {ALL_DISTRICT_OPTIONS.filter((d) => d.region !== 'Kerala').map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="space-y-1">
                <Label>Manual Location / Specific Venue</Label>
                <Input
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="e.g. Grand Hyatt Bolgatty, Kovalam Beach"
                />
              </div>
            </div>
          )}

          {field === 'all' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Client Name</Label>
                  <Input
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="Client name"
                  />
                </div>
                <div className="space-y-1">
                  <Label>
                    Phone / WhatsApp <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    type="tel"
                    value={phoneVal}
                    onChange={(e) => setPhoneVal(e.target.value)}
                    placeholder="e.g. 98765 43210"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>
                    Event Date &amp; Program <span className="text-red-500">*</span>
                  </Label>
                  <button
                    type="button"
                    onClick={() => setEventDays((prev) => [...prev, { date: '', program: '' }])}
                    className="text-[11px] font-semibold text-[#111827] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Day</span>
                  </button>
                </div>
                {eventDays.map((ep, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center">
                    <DatePicker
                      value={ep.date}
                      onChange={(val) =>
                        setEventDays((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, date: val } : item))
                        )
                      }
                      placeholder="Pick event date"
                    />
                    <Input
                      value={ep.program}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEventDays((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, program: val } : item))
                        );
                      }}
                      placeholder="Program (e.g. Wedding, Haldi)"
                    />
                    {eventDays.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setEventDays((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-9 w-9 rounded-[8px] border border-gray-200 dark:border-neutral-700 text-gray-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                        title="Remove day"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Agreed Shoot Rate (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={workPrice}
                    onChange={(e) => setWorkPrice(e.target.value)}
                    placeholder="0"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Advance Paid (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={advancePaid}
                    onChange={(e) => setAdvancePaid(e.target.value)}
                    placeholder="0"
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Location / Venue</Label>
                <Input
                  value={locationVal}
                  onChange={(e) => setLocationVal(e.target.value)}
                  placeholder="Venue or city"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 flex-row justify-end pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="h-9 text-gray-600"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={loading || (field === 'status' && !selectedStatusId)}
            className="h-9 bg-[var(--primary)] hover:opacity-90 text-white min-w-[80px]"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
