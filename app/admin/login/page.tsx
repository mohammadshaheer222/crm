'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  Loader2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const isExpired = searchParams.get('expired') === 'true';

  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/login')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.authenticated) {
          window.location.href = '/admin';
          return;
        }
        setNeedsSetup(Boolean(data.needsSetup));
      })
      .catch(() => {
        // Fallback to login form
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const payload = needsSetup ? { name, email, password } : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      toast.success(needsSetup ? 'Super Admin account created!' : 'Signed in to Admin Portal');
      window.location.href = '/admin';
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
        <p className="text-xs text-gray-500">Checking Super Admin status...</p>
      </div>
    );
  }

  return (
    <Card className="shadow-xl border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#111317]">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-9 h-9 rounded-2xl bg-[#111827] dark:bg-white text-white dark:text-[#111827] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="text-lg">
              {needsSetup ? 'Setup Super Admin' : 'Super Admin Portal'}
            </CardTitle>
            <CardDescription className="text-xs">
              {needsSetup
                ? 'Create the platform administrator account to manage wedding photography teams & subscriptions.'
                : 'Sign in to onboard wedding photographers and manage free trial subscriptions.'}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isExpired && !needsSetup && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Your admin session has expired. Please sign in again.</span>
          </div>
        )}

        {needsSetup && (
          <div className="mb-4 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-200 text-xs flex items-start gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>
              First-time setup: Create your Super Admin credentials. Once created, public setup is locked.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div className="space-y-1.5">
              <Label htmlFor="admin-name">Admin Name</Label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  id="admin-name"
                  type="text"
                  placeholder="Platform Admin"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-9 rounded-2xl"
                  required
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Admin Email</Label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id="admin-email"
                type="email"
                placeholder="admin@crmflow.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9 rounded-2xl"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Password</Label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id="admin-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 rounded-2xl"
                required
                minLength={needsSetup ? 6 : 1}
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-[#111827] hover:bg-black dark:bg-white dark:text-[#111827] dark:hover:bg-neutral-200 font-semibold h-10"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                {needsSetup ? 'Create Super Admin & Enter' : 'Sign In to Admin Portal'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 pt-4 border-t border-gray-100 dark:border-neutral-800 text-center">
          <Link
            href="/login"
            className="text-xs font-medium text-gray-500 hover:text-gray-900 dark:text-neutral-400 dark:hover:text-white transition-colors"
          >
            Looking for Studio / Photographer Login? Sign in here →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0c0d0e] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <div className="inline-flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-[#111827] dark:text-white tracking-tight">CRM</span>
            <span className="text-xs font-bold text-gray-600 dark:text-neutral-400 uppercase tracking-wider">Flow</span>
            <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#111827] text-white dark:bg-white dark:text-[#111827]">
              Admin
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-neutral-400">
            Photographer Onboarding &amp; Subscription Control
          </p>
        </div>

        <Suspense
          fallback={
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
            </div>
          }
        >
          <AdminLoginForm />
        </Suspense>
      </div>
    </div>
  );
}
