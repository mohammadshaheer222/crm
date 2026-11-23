'use client';
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Camera } from 'lucide-react';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import { AuthProvider, useAuth } from '@/hooks/useAuth';

function DashboardContent({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  // Route permission protection for staff with restricted tabs (admins always have full access)
  const allowed = user?.allowedNavItems;
  const hasRestrictedNav = Boolean(user && user.role !== 'admin' && Array.isArray(allowed) && allowed.length > 0);

  const isCurrentPathBlocked = hasRestrictedNav && (() => {
    if (pathname === '/') {
      return !allowed!.includes('/');
    }
    const knownSections = [
      '/clients',
      '/map',
      '/calendar',
      '/notepad',
      '/packages',
      '/activity',
      '/team',
      '/settings',
    ];
    const matchingSection = knownSections.find(
      (sec) => pathname === sec || pathname.startsWith(sec + '/')
    );
    if (matchingSection) {
      return !allowed!.includes(matchingSection);
    }
    return false;
  })();

  useEffect(() => {
    if (user && isCurrentPathBlocked && hasRestrictedNav) {
      const fallback = allowed!.find((item) => item !== '/') || allowed![0] || '/clients';
      router.replace(fallback);
    }
  }, [user, isCurrentPathBlocked, hasRestrictedNav, allowed, router]);

  if (user && isCurrentPathBlocked && hasRestrictedNav) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-[#fafbfc] dark:bg-[#0c0d0e]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-full border-3 border-[var(--primary,#17AA5C)] border-t-transparent animate-spin" />
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-neutral-500">Redirecting to permitted section...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] min-h-[100dvh] overflow-hidden bg-[#F8FAFC] dark:bg-[#0c0d0e] text-gray-900 dark:text-[#f3f4f6]">
      {/* Sidebar (Desktop and Mobile Drawer) */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Header onOpenMobileNav={() => setSidebarOpen(true)} />

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 pb-8 bg-[#F8FAFC] dark:bg-[#0c0d0e]">
          <div key={pathname} className="max-w-7xl mx-auto space-y-6 animate-page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <DashboardContent>{children}</DashboardContent>
    </AuthProvider>
  );
}
