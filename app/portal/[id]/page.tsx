'use client';

import React, { useState, useEffect, use } from 'react';
import {
  Camera,
  Calendar,
  MapPin,
  CheckCircle2,
  Clock,
  IndianRupee,
  MessageCircle,
  ExternalLink,
  Sparkles,
  HardDrive,
  Video,
  Image as ImageIcon,
  CheckSquare,
  Film,
  BookOpen,
  Package,
  ShieldCheck,
  Heart,
  Download,
  Receipt,
  Phone,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DeliverableMilestone, PaymentInstallment, Client } from '@/types';
import { openWhatsApp } from '@/lib/whatsapp';
import { InvoiceModal } from '@/components/clients/InvoiceModal';

const MILESTONE_ICONS: Record<string, React.ReactNode> = {
  'raw-backup': <HardDrive className="w-5 h-5 text-gray-700" />,
  'teaser-reel': <Video className="w-5 h-5 text-[#111827]" />,
  'photo-gallery': <ImageIcon className="w-5 h-5 text-blue-600" />,
  'photo-selections': <CheckSquare className="w-5 h-5 text-amber-600" />,
  'wedding-film': <Film className="w-5 h-5 text-[#111827]" />,
  'album-shipped': <BookOpen className="w-5 h-5 text-emerald-600" />,
};

interface PortalData {
  _id: string;
  clientId: string;
  name: string;
  date?: string;
  dates?: string[];
  location?: string;
  requirements?: string[];
  packageDetails?: string;
  workPrice: number;
  advancePaid: number;
  paymentStatus: string;
  deliverables: DeliverableMilestone[];
  installments: PaymentInstallment[];
}

export default function ClientPortalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [selectedInstallment, setSelectedInstallment] = useState<PaymentInstallment | null>(null);

  useEffect(() => {
    fetch(`/api/portal/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Booking not found');
        return res.json();
      })
      .then((json) => {
        setData(json.data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Could not load booking');
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 font-sans">
        <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center text-[#111827] animate-pulse shadow-xs">
          <Camera className="w-7 h-7" />
        </div>
        <p className="text-sm font-bold text-gray-700 mt-4">Loading your booking portal...</p>
        <p className="text-xs text-gray-400 mt-1">Studio Production</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 text-center font-sans">
        <div className="max-w-md bg-white p-8 rounded-3xl shadow-xs border-none space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white flex items-center justify-center mx-auto">
            <Camera className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-gray-900 tracking-tight">Booking Portal Not Found</h2>
          <p className="text-xs text-gray-500 leading-relaxed">
            Please check the link provided by the studio or message the team directly on WhatsApp.
          </p>
          <Button
            onClick={() =>
              openWhatsApp(
                '15550100',
                'Client',
                'Hi! I am inquiring about my personalized client portal link.'
              )
            }
            className="bg-[var(--primary)] hover:opacity-90 text-white text-xs rounded-2xl shadow-xs gap-1.5 h-10 w-full font-bold cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat with Studio Team</span>
          </Button>
        </div>
      </div>
    );
  }

  const completedCount = data.deliverables.filter((d) => d.status === 'completed').length;
  const totalDeliverables = data.deliverables.length;
  const progressPercent = totalDeliverables > 0 ? Math.round((completedCount / totalDeliverables) * 100) : 0;

  const totalCollected = data.installments.reduce((sum, inst) => {
    return sum + (inst.status === 'paid' ? (inst.paidAmount || inst.amount || 0) : 0);
  }, 0);
  const remainingBalance = Math.max(0, data.workPrice - totalCollected);

  const formattedDate = data.date
    ? new Date(data.date).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Date to be finalized';

  return (
    <div className="min-h-screen bg-[#EEF2F6] pb-16 font-sans selection:bg-[#111827] selection:text-white">
      {/* Studio Header Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 shadow-xs border-b border-gray-200/60">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#111827] flex items-center justify-center text-white font-bold shadow-xs">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold text-gray-900 tracking-tight leading-none">
                  Studio Production
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Official Client Portal</span>
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Cinematic Wedding Films & Photography
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() =>
              openWhatsApp(
                '15550100',
                data.name,
                `Hi! Inquiring about our wedding shoot project (${data.name}).`
              )
            }
            className="bg-[var(--primary)] hover:opacity-90 text-white text-xs gap-1.5 h-9 px-3.5 rounded-2xl shadow-xs font-bold cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Chat with Studio</span>
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Welcome Hero Card */}
        <div className="bg-gradient-to-br from-white via-gray-50/50 to-slate-100/50 rounded-3xl p-6 sm:p-8 shadow-xs border border-gray-200/80 space-y-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-bold border border-[var(--primary)]/20">
              <Heart className="w-3.5 h-3.5 fill-[var(--primary)]" />
              <span>Wedding Production Journey</span>
            </span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-gray-900 tracking-tight">
              Welcome, {data.name}
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1.5 leading-relaxed max-w-2xl font-medium">
              We are delighted to be capturing your timeless celebration. Track your post-production milestones, view & download your films, and review payment receipts below.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm text-gray-600 flex-wrap pt-1">
            <span className="flex items-center gap-1.5 font-semibold bg-white border border-gray-200/80 px-3 py-1.5 rounded-2xl shadow-2xs">
              <Calendar className="w-4 h-4 text-[var(--primary)]" />
              <span>{formattedDate}</span>
            </span>
            {data.location && (
              <span className="flex items-center gap-1.5 font-semibold bg-white border border-gray-200/80 px-3 py-1.5 rounded-2xl shadow-2xs">
                <MapPin className="w-4 h-4 text-[var(--primary)]" />
                <span>{data.location}</span>
              </span>
            )}
          </div>
        </div>

        {/* Section 1: Deliverables & Download Links */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/60 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-base sm:text-lg font-black text-gray-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#111827]" />
                <span>Photos & Films Delivery Tracker</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5 font-medium">
                Real-time progress of your teaser, photo gallery, film edits, and album.
              </p>
            </div>
            <div className="text-xs font-extrabold text-gray-800 bg-gray-100 px-3.5 py-1.5 rounded-full self-start sm:self-auto">
              {completedCount} of {totalDeliverables} Delivered ({progressPercent}%)
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden p-0.5">
            <div
              className="bg-[var(--primary)] h-full rounded-full transition-all duration-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Milestone Cards */}
          <div className="space-y-3.5 pt-1">
            {data.deliverables.map((m) => {
              const isDone = m.status === 'completed';
              const isInProgress = m.status === 'in-progress';
              const icon = MILESTONE_ICONS[m.id] || <Sparkles className="w-5 h-5 text-[#111827]" />;

              return (
                <div
                  key={m.id}
                  className={`p-4 sm:p-5 rounded-2xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isDone
                      ? 'bg-emerald-50/40 shadow-xs'
                      : isInProgress
                      ? 'bg-red-50/40 shadow-xs'
                      : 'bg-gray-50/70'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-800'
                          : isInProgress
                          ? 'bg-red-100 text-[#111827]'
                          : 'bg-white text-gray-400 shadow-2xs'
                      }`}
                    >
                      {icon}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-extrabold text-gray-900 truncate">
                          {m.title}
                        </h4>
                        <span
                          className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                            isDone
                              ? 'bg-emerald-100 text-emerald-800'
                              : isInProgress
                              ? 'bg-red-100 text-[#111827] animate-pulse'
                              : 'bg-gray-200/80 text-gray-600'
                          }`}
                        >
                          {isDone ? 'Ready & Delivered ✅' : isInProgress ? 'Editing in Progress 🎬' : 'Scheduled ⏳'}
                        </span>
                      </div>
                      {m.targetDays ? (
                        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                          Target: Day {m.targetDays}
                        </p>
                      ) : null}
                      {m.description && (
                        <p className="text-xs text-gray-500 leading-relaxed font-medium">{m.description}</p>
                      )}
                    </div>
                  </div>

                  {/* Link action if available */}
                  {m.link ? (
                    <a
                      href={m.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold shadow-xs shrink-0 transition-opacity w-full sm:w-auto"
                    >
                      <span>View & Download</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] font-semibold text-gray-400 italic self-start sm:self-auto shrink-0">
                      {isDone ? 'Files delivered directly' : 'Link will be posted once ready'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Billing & Installment Receipts */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border-none space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-base sm:text-lg font-black text-gray-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#111827]" />
                <span>Payment Summary & Installments</span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5 font-medium">
                Transparent studio billing milestones and official payment receipts.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedInstallment(null);
                  setInvoiceModalOpen(true);
                }}
                className="h-8 text-xs font-bold gap-1.5 rounded-2xl border-gray-300 hover:bg-gray-50 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#111827]" />
                <span>Invoice / Receipt</span>
              </Button>
              <span className="px-3 py-1.5 rounded-2xl bg-emerald-50 text-emerald-800">
                Paid: ₹{totalCollected.toLocaleString('en-IN')}
              </span>
              <span className="px-3 py-1.5 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white">
                Balance: ₹{remainingBalance.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {data.installments.map((inst, idx) => {
              const isPaid = inst.status === 'paid';
              return (
                <div
                  key={inst.id}
                  className={`p-5 rounded-2xl flex flex-col justify-between space-y-4 ${
                    isPaid ? 'bg-emerald-50/40 shadow-xs' : 'bg-gray-50/70 shadow-xs'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Milestone {idx + 1}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                          isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {isPaid ? 'Received ✅' : 'Due ⏳'}
                      </span>
                    </div>
                    <h5 className="font-extrabold text-gray-900 text-sm">{inst.name}</h5>
                    <p className="text-xs text-gray-500 font-medium">{inst.dueDate}</p>
                    <p className="text-2xl font-black font-mono text-gray-900 pt-2">
                      ₹{inst.amount.toLocaleString('en-IN')}
                    </p>
                  </div>

                  {isPaid && inst.paidAt && (
                    <div className="pt-2 border-t border-emerald-100">
                      <p className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          Receipt on{' '}
                          {new Date(inst.paidAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedInstallment(inst);
                      setInvoiceModalOpen(true);
                    }}
                    className="text-[11px] font-bold text-[#111827] hover:underline flex items-center gap-1 pt-1 cursor-pointer"
                  >
                    <Receipt className="w-3 h-3 text-[#111827]" />
                    <span>{isPaid ? 'View Payment Receipt' : 'View Installment Invoice'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 3: Confirmed Package Details */}
        {data.packageDetails && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xs border border-slate-200/60 space-y-3">
            <h3 className="text-base sm:text-lg font-black text-gray-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-[#111827]" />
              <span>Confirmed Package Scope</span>
            </h3>
            <div className="p-4 sm:p-5 rounded-2xl bg-gray-50 text-xs text-gray-700 whitespace-pre-wrap leading-relaxed font-sans font-medium border border-gray-100">
              {data.packageDetails}
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="text-center pt-6 text-xs text-gray-400 space-y-1">
          <p className="font-semibold text-gray-500">© {new Date().getFullYear()} Studio Production. All rights reserved.</p>
          <p>Cinematic Wedding Films & Photography • Dedicated to timeless memories</p>
        </footer>
      </main>

      {/* Official Tax Invoice & Payment Receipt Modal */}
      {data && (
        <InvoiceModal
          open={invoiceModalOpen}
          onOpenChange={setInvoiceModalOpen}
          client={data as unknown as Client}
          installment={selectedInstallment}
        />
      )}
    </div>
  );
}
