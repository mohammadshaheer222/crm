'use client';
import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Camera, Lock, Mail, ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpired = searchParams.get('expired') === 'true';
  const redirectParam = searchParams.get('redirect');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'SUBSCRIPTION_EXPIRED') {
          const params = new URLSearchParams();
          if (data.studioName) params.set('studio', data.studioName);
          if (data.name) params.set('name', data.name);
          const q = params.toString();
          window.location.href = q ? `/subscription-expired?${q}` : '/subscription-expired';
          return;
        }
        throw new Error(data.error || 'Invalid credentials');
      }

      toast.success('Signed in successfully');

      // Cache session immediately for instantaneous access
      if (data.user) {
        try {
          localStorage.setItem('crm_user_session', JSON.stringify(data.user));
        } catch {}
      }

      // Determine landing page according to user permissions (admins always land on Home)
      let defaultPath = '/';
      const allowed = data.user?.allowedNavItems;
      if (data.user?.role !== 'admin' && Array.isArray(allowed) && allowed.length > 0) {
        if (!allowed.includes('/')) {
          defaultPath = allowed[0] || '/clients';
        }
      }

      // Safely validate redirect path to prevent open redirects or landing on forbidden Home page
      const destination =
        redirectParam &&
        redirectParam.startsWith('/') &&
        !redirectParam.startsWith('//') &&
        (redirectParam !== '/' || defaultPath === '/')
          ? redirectParam
          : defaultPath;

      // Perform full browser navigation so cookies and session state are cleanly initialized
      window.location.href = destination;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-sm border-gray-100">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg">Welcome Back</CardTitle>
        <CardDescription>
          Enter your credentials to access the production management system.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isExpired && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Your session has expired. Please sign in again to continue.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id="email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
                required
              />
            </div>
          </div>

          <Button type="submit" className="w-full mt-2 bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl font-semibold shadow-xs transition-all cursor-pointer" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                Sign In
                <ArrowRight className="w-4 h-4 ml-2 text-[#111827]" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#fafbfc]">
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="flex flex-col items-center mb-8">
          <div className="flex items-center gap-1.5">
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">CRM</h1>
            <span className="text-sm font-bold text-[#111827] bg-emerald-50 px-2 py-0.5 rounded-2xl border border-emerald-200">
              Flow
            </span>
          </div>
          <p className="text-xs text-gray-400 font-medium mt-1">
            Studio Management & Production CRM
          </p>
        </div>

        <Suspense
          fallback={
            <Card className="rounded-2xl shadow-sm border-gray-100 p-6">
              <div className="h-48 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#111827]" />
              </div>
            </Card>
          }
        >
          <LoginForm />
        </Suspense>

        <div className="mt-6 flex items-center justify-center gap-3 text-[11px] text-gray-400 font-medium">
          <Link href="/privacy" className="hover:text-gray-700 hover:underline">
            Privacy Policy
          </Link>
          <span>•</span>
          <Link href="/terms" className="hover:text-gray-700 hover:underline">
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
