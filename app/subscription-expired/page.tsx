'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Clock, ShieldAlert, ArrowLeft, Sparkles, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

function SubscriptionExpiredContent() {
  const searchParams = useSearchParams();
  const studio = searchParams.get('studio');
  const name = searchParams.get('name');

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0c0d0e] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <div className="inline-flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[#111827] dark:text-white tracking-tight">CRM</span>
            <span className="text-xs font-bold text-gray-600 dark:text-neutral-400 uppercase tracking-wider">Flow</span>
          </div>
          <p className="text-xs text-gray-500 dark:text-neutral-400">
            Wedding Photography Studio Management
          </p>
        </div>

        <Card className="border-amber-200/80 dark:border-amber-900/50 shadow-lg bg-white dark:bg-[#111317]">
          <CardHeader className="text-center pb-3">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center mb-3">
              <Clock className="w-7 h-7 text-amber-600 dark:text-amber-400" />
            </div>
            <CardTitle className="text-xl font-bold text-gray-900 dark:text-white">
              Free Subscription Expired
            </CardTitle>
            <CardDescription className="text-sm text-gray-500 dark:text-neutral-400 mt-1">
              {studio || name ? (
                <>
                  Access for <span className="font-semibold text-gray-800 dark:text-neutral-200">{studio || name}</span> has ended.
                </>
              ) : (
                'Your free trial subscription period has ended.'
              )}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 space-y-2 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Your studio data, client bookings, shoot schedules, and team records are safely preserved.
                  To restore access immediately, please contact the platform administrator to extend or upgrade your subscription.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-gray-600 dark:text-neutral-300">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Need more time?</span>
              </div>
              <span className="font-semibold text-gray-900 dark:text-white flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                Contact Super Admin
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button asChild variant="outline" className="flex-1 rounded-2xl">
                <Link href="/login">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Login
                </Link>
              </Button>
              <Button asChild className="flex-1 rounded-2xl bg-[#111827] hover:bg-black dark:bg-white dark:text-[#111827] dark:hover:bg-neutral-200">
                <Link href="/login">
                  Check Status Again
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SubscriptionExpiredPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0c0d0e]">
          <div className="w-8 h-8 rounded-full border-2 border-gray-900 dark:border-white border-t-transparent animate-spin" />
        </div>
      }
    >
      <SubscriptionExpiredContent />
    </Suspense>
  );
}
