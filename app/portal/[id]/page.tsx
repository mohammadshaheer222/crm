'use client';

import React, { useState, useEffect, use } from 'react';
import {
  Camera,
  Calendar,
  MapPin,
  CheckCircle2,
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
  Receipt,
  FileText,
  IndianRupee,
  Wallet,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DeliverableMilestone, PaymentInstallment, Client } from '@/types';
import { openWhatsApp } from '@/lib/whatsapp';
import { InvoiceModal } from '@/components/clients/InvoiceModal';
import { StatusBadge } from '@/components/clients/StatusBadge';
import { StatsCard } from '@/components/dashboard/StatsCard';

const MILESTONE_ICONS: Record<string, React.ReactNode> = {
  'raw-backup': <HardDrive className="w-[18px] h-[18px] text-gray-600 dark:text-neutral-300" />,
  'teaser-reel': <Video className="w-[18px] h-[18px] text-indigo-600 dark:text-indigo-400" />,
  'photo-gallery': <ImageIcon className="w-[18px] h-[18px] text-blue-600 dark:text-blue-400" />,
  'photo-selections': <CheckSquare className="w-[18px] h-[18px] text-amber-600 dark:text-amber-400" />,
  'wedding-film': <Film className="w-[18px] h-[18px] text-violet-600 dark:text-violet-400" />,
  'album-shipped': <BookOpen className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400" />,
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
  status?: { name: string; color: string } | string;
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
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0c0d0e] flex flex-col items-center justify-center p-4 font-sans">
        <div className="w-11 h-11 rounded-[10px] bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)] flex items-center justify-center text-[var(--primary)]">
          <div className="w-5 h-5 rounded-full border-2 border-[var(--primary)] border-t-transparent animate-spin" />
        </div>
        <p className="text-sm font-bold text-gray-800 dark:text-white mt-4">
          Loading booking portal...
        </p>
        <p className="text-xs text-gray-400 dark:text-neutral-500 mt-1">
          Studio Production
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0c0d0e] flex flex-col items-center justify-center p-4 text-center font-sans">
        <div className="max-w-md w-full bg-white dark:bg-[#14171d] p-7 rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] space-y-4">
          <div className="w-12 h-12 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-900 dark:text-white flex items-center justify-center mx-auto">
            <Camera className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              Booking Portal Not Found
            </h2>
            <p className="text-xs text-gray-500 dark:text-neutral-400 leading-relaxed">
              Please check the link provided by the studio or message the team directly on WhatsApp.
            </p>
          </div>
          <Button
            onClick={() =>
              openWhatsApp(
                '15550100',
                'Client',
                'Hi! I am inquiring about my personalized client portal link.'
              )
            }
            className="bg-[var(--primary)] hover:opacity-90 text-white text-xs rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] gap-1.5 h-9 w-full font-bold cursor-pointer"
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
  const progressPercent =
    totalDeliverables > 0 ? Math.round((completedCount / totalDeliverables) * 100) : 0;

  const totalCollected = data.installments.reduce((sum, inst) => {
    return sum + (inst.status === 'paid' ? inst.paidAmount || inst.amount || 0 : 0);
  }, 0);
  const remainingBalance = Math.max(0, data.workPrice - totalCollected);

  const formattedDate = data.date
    ? new Date(data.date).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Date to be finalized';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0c0d0e] text-gray-900 dark:text-[#f3f4f6] pb-14 font-sans">
      {/* Top Bar matching CRM Header */}
      <header className="h-14 w-full bg-white dark:bg-[#111317] border-b border-gray-100 dark:border-neutral-800/80 sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[var(--primary)] flex items-center justify-center text-white shrink-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white tracking-tight truncate">
                  Studio Production
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3 text-[var(--primary)]" />
                  <span>Client Portal</span>
                </span>
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-500 font-medium truncate">
                Booking Tracker &amp; Billing Portal
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() =>
              openWhatsApp(
                '15550100',
                data.name,
                `Hi! Inquiring about our shoot project (${data.name}).`
              )
            }
            className="flex items-center gap-1.5 bg-[var(--primary)] hover:opacity-90 text-white rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-3.5 h-9 text-xs font-bold transition-all cursor-pointer shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Chat with Studio</span>
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Clean CRM-style Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-up">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {data.clientId && (
                <span className="text-xs font-bold tabular-nums text-gray-500 dark:text-neutral-300 bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-2.5 py-0.5 rounded-[10px]">
                  {data.clientId}
                </span>
              )}
              {data.status && <StatusBadge status={data.status as any} size="sm" />}
            </div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
              Welcome, {data.name}
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium">
              Track your post-production milestones, download deliverables, and view payment receipts.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-neutral-200 bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-3 py-2 rounded-[10px]">
              <Calendar className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>{formattedDate}</span>
            </span>
            {data.location && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-neutral-200 bg-white dark:bg-[#14171d] shadow-[0_8px_30px_rgb(0,0,0,0.02)] px-3 py-2 rounded-[10px]">
                <MapPin className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>{data.location}</span>
              </span>
            )}
          </div>
        </div>

        {/* 4 Clean CRM Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 animate-fade-up delay-75">
          <StatsCard
            title="Deliverables"
            value={`${completedCount} / ${totalDeliverables}`}
            icon={Sparkles}
            color="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50"
            description={`${progressPercent}% completed`}
          />
          <StatsCard
            title="Package Rate"
            value={`₹${(data.workPrice || 0).toLocaleString('en-IN')}`}
            icon={IndianRupee}
            color="text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50"
            description="Agreed booking value"
          />
          <StatsCard
            title="Total Paid"
            value={`₹${totalCollected.toLocaleString('en-IN')}`}
            icon={Wallet}
            color="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50"
            description="Payments received"
          />
          <StatsCard
            title="Balance Due"
            value={`₹${remainingBalance.toLocaleString('en-IN')}`}
            icon={Clock}
            color="text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50"
            description={remainingBalance === 0 ? 'Fully settled' : 'Remaining balance'}
          />
        </div>

        {/* Section 1: Deliverables Tracker */}
        <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] p-5 sm:p-6 space-y-4 animate-fade-up delay-150">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-gray-900 dark:text-white">
                  Photos &amp; Films Delivery Tracker
                </h2>
                <p className="text-[11px] text-gray-400 font-medium">
                  Real-time progress of your teaser, photo gallery, film edits, and album
                </p>
              </div>
            </div>
            <span className="text-xs font-bold tabular-nums text-gray-700 dark:text-neutral-200 bg-gray-100 dark:bg-neutral-800 px-3 py-1 rounded-[10px] self-start sm:self-auto">
              {progressPercent}% Complete
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-gray-100 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-[var(--primary)] h-full rounded-full transition-all duration-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Milestone Rows */}
          <div className="divide-y divide-gray-100 dark:divide-neutral-800">
            {data.deliverables.map((m) => {
              const isDone = m.status === 'completed';
              const isInProgress = m.status === 'in-progress';
              const icon = MILESTONE_ICONS[m.id] || (
                <Sparkles className="w-[18px] h-[18px] text-gray-600 dark:text-neutral-300" />
              );

              return (
                <div
                  key={m.id}
                  className="py-3.5 px-2 -mx-2 rounded-[10px] hover:bg-gray-50/70 dark:hover:bg-neutral-800/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/50'
                          : isInProgress
                          ? 'bg-indigo-50 dark:bg-indigo-950/50'
                          : 'bg-gray-100 dark:bg-neutral-800'
                      }`}
                    >
                      {icon}
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {m.title}
                        </h3>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-[10px] ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : isInProgress
                              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'bg-gray-100 text-gray-600 dark:bg-neutral-800 dark:text-neutral-400'
                          }`}
                        >
                          {isDone ? 'Delivered' : isInProgress ? 'In Progress' : 'Scheduled'}
                        </span>
                        {m.targetDays ? (
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                            Day {m.targetDays}
                          </span>
                        ) : null}
                      </div>
                      {m.description && (
                        <p className="text-xs text-gray-500 dark:text-neutral-400 leading-relaxed font-medium">
                          {m.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {m.link ? (
                    <a
                      href={m.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 h-8 rounded-[10px] bg-[var(--primary)] hover:opacity-90 text-white text-xs font-bold shrink-0 transition-opacity w-full sm:w-auto"
                    >
                      <span>View &amp; Download</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] font-medium text-gray-400 dark:text-neutral-500 self-start sm:self-auto shrink-0">
                      {isDone ? 'Files delivered directly' : 'Link posted when ready'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Payment Summary & Installments */}
        <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] p-5 sm:p-6 space-y-4 animate-fade-up delay-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-gray-900 dark:text-white">
                  Payment Summary &amp; Installments
                </h2>
                <p className="text-[11px] text-gray-400 font-medium">
                  Studio billing milestones and official payment receipts
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedInstallment(null);
                setInvoiceModalOpen(true);
              }}
              className="h-8.5 text-xs font-bold gap-1.5 rounded-[10px] border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-800 cursor-pointer self-start sm:self-auto"
            >
              <FileText className="w-3.5 h-3.5 text-gray-600 dark:text-neutral-300" />
              <span>Full Invoice / Receipt</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {data.installments.map((inst, idx) => {
              const isPaid = inst.status === 'paid';
              return (
                <div
                  key={inst.id}
                  className="p-4 sm:p-5 rounded-[10px] bg-gray-50/70 dark:bg-[#181c24] border border-gray-100 dark:border-neutral-800 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Milestone {idx + 1}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-[10px] ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {isPaid ? 'Paid' : 'Pending'}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                      {inst.name}
                    </h3>
                    {inst.dueDate && (
                      <p className="text-xs text-gray-500 dark:text-neutral-400 font-medium">
                        {inst.dueDate}
                      </p>
                    )}
                    <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-gray-900 dark:text-white pt-1.5 tracking-tight">
                      ₹{(inst.amount || 0).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-gray-200/70 dark:border-neutral-800">
                    {isPaid && inst.paidAt && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          Paid{' '}
                          {new Date(inst.paidAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInstallment(inst);
                        setInvoiceModalOpen(true);
                      }}
                      className="text-xs font-bold text-gray-800 dark:text-neutral-200 hover:text-[var(--primary)] dark:hover:text-[var(--primary)] flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>{isPaid ? 'View Payment Receipt' : 'View Installment Invoice'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 3: Confirmed Package Details */}
        {data.packageDetails && (
          <div className="rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] border-none bg-white dark:bg-[#14171d] p-5 sm:p-6 space-y-3 animate-fade-up delay-250">
            <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100 dark:border-neutral-800">
              <div className="w-9 h-9 rounded-[10px] bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-gray-900 dark:text-white">
                  Confirmed Package Scope
                </h2>
                <p className="text-[11px] text-gray-400 font-medium">
                  Agreed shoot deliverables and coverage notes
                </p>
              </div>
            </div>
            <div className="p-4 rounded-[10px] bg-gray-50/80 dark:bg-[#181c24] border border-gray-100 dark:border-neutral-800 text-xs text-gray-700 dark:text-neutral-300 whitespace-pre-wrap leading-relaxed font-medium">
              {data.packageDetails}
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="text-center pt-4 text-xs text-gray-400 dark:text-neutral-500 space-y-1">
          <p className="font-semibold text-gray-500 dark:text-neutral-400">
            © {new Date().getFullYear()} Studio Production. All rights reserved.
          </p>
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
