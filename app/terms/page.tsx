import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service | CRM Flow',
  description: 'Terms of Service for CRM Flow Studio Management & Production CRM.',
};

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-[#fafbfc] py-12 px-4 sm:px-6 lg:px-8 text-gray-800">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200/80 p-6 sm:p-10 shadow-xs space-y-6">
        <div className="border-b border-gray-100 pb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Terms of Service</h1>
            <p className="text-xs text-gray-500 mt-1">CRM Flow — Studio Management &amp; Production CRM</p>
          </div>
          <Link
            href="/login"
            className="text-xs font-bold text-[#111827] hover:underline shrink-0"
          >
            Back to Login
          </Link>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-gray-700">
          <h2 className="text-base font-bold text-gray-900">1. Acceptance of Terms</h2>
          <p>
            By accessing or using CRM Flow, you agree to be bound by these Terms of Service and our Privacy Policy.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-gray-700">
          <h2 className="text-base font-bold text-gray-900">2. Studio Accounts &amp; Usage</h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials and all lead,
            calendar, and client data managed within your studio workspace.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-gray-700">
          <h2 className="text-base font-bold text-gray-900">3. Third-Party Integrations</h2>
          <p>
            Optional integrations such as Google Calendar sync are provided to streamline shoot scheduling. Enabling
            Google Calendar sync is voluntary and can be disconnected at any time inside your workspace settings.
          </p>
        </section>

        <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <Link href="/privacy" className="hover:text-gray-900 hover:underline font-semibold">
            Privacy Policy
          </Link>
          <span>CRM Flow</span>
        </div>
      </div>
    </main>
  );
}
