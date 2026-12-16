import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy | CRM Flow',
  description: 'Privacy Policy and Google Calendar data usage disclosure for CRM Flow.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#fafbfc] py-12 px-4 sm:px-6 lg:px-8 text-gray-800">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-gray-200/80 p-6 sm:p-10 shadow-xs space-y-6">
        <div className="border-b border-gray-100 pb-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Privacy Policy</h1>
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
          <h2 className="text-base font-bold text-gray-900">1. Information We Collect</h2>
          <p>
            CRM Flow collects account details you provide (name, studio name, email address, and phone number)
            along with client leads, shoot dates, event programs, and booking records entered into your workspace.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-gray-700">
          <h2 className="text-base font-bold text-gray-900">2. Google Calendar Integration &amp; Data Usage</h2>
          <p>
            When you connect your Google account using <strong>Connect Google Calendar</strong>, CRM Flow requests
            access only to:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Calendar Events (<code>calendar.events</code>):</strong> Used solely to automatically create,
              update, and remove shoot events on your selected Google Calendar when a lead is marked <em>Booked</em> or updated.
            </li>
            <li>
              <strong>Calendar List (<code>calendar.readonly</code>):</strong> Used only to let you choose which
              Google Calendar receives your studio bookings.
            </li>
            <li>
              <strong>Account Email (<code>userinfo.email</code>):</strong> Used to display which Google account is
              currently connected inside your CRM workspace.
            </li>
          </ul>
          <p>
            OAuth access and refresh tokens are encrypted at rest using AES-256-GCM encryption. CRM Flow does not sell,
            rent, or share Google user data with third parties or use it for advertising. You may revoke access at any
            time by clicking <strong>Disconnect Google Calendar</strong> inside the CRM or from your Google Account
            security settings.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-gray-700">
          <h2 className="text-base font-bold text-gray-900">3. Google API Limited Use Compliance</h2>
          <p>
            CRM Flow&apos;s use and transfer to any other app of information received from Google APIs adheres to the{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noreferrer"
              className="text-indigo-600 hover:underline font-medium"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-gray-700">
          <h2 className="text-base font-bold text-gray-900">4. Data Retention &amp; Deletion</h2>
          <p>
            Your workspace data and integration tokens are retained only while your account is active. Disconnecting
            Google Calendar immediately revokes and deletes stored OAuth tokens from our database.
          </p>
        </section>

        <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <Link href="/terms" className="hover:text-gray-900 hover:underline font-semibold">
            Terms of Service
          </Link>
          <span>CRM Flow</span>
        </div>
      </div>
    </main>
  );
}
