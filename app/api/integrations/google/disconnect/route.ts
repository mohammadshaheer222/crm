import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/apiMiddleware';
import { connectDB } from '@/lib/db';
import GoogleIntegration from '@/models/GoogleIntegration';
import { revokeGoogleIntegrationTokens } from '@/lib/googleCalendar';
import { handleApiError } from '@/lib/apiError';

export async function DELETE(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    await connectDB();
    const existing = await GoogleIntegration.findOne({ userId: user.userId });
    if (existing) {
      await revokeGoogleIntegrationTokens(existing);
      await GoogleIntegration.findOneAndDelete({ userId: user.userId });
    }
    return NextResponse.json({
      connected: false,
      message: 'Google Calendar disconnected and token revoked',
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to disconnect Google Calendar');
  }
}
