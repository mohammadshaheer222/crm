import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Status from '@/models/Status';
import { requireAdmin } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';

const DEFAULT_STATUSES = [
  {
    name: 'New',
    color: '#F97316',
    order: 1,
    isDefault: true,
    whatsappMessage:
      'Hello {name}! 👋 Thank you for reaching out to us. We specialize in premium films & photography. We would love to learn more about your vision for {date}. When is a good time to connect?',
  },
  {
    name: 'Open',
    color: '#3B82F6',
    order: 2,
    isDefault: true,
    whatsappMessage:
      'Hello {name}! 👋 Following up regarding your inquiry for {date}. Please let us know if you have any questions or package customization requests!',
  },
  {
    name: 'In Progress',
    color: '#EAB308',
    order: 3,
    isDefault: true,
    whatsappMessage:
      'Hi {name}! 👋 We are currently processing your project requirements for {date}. We will update you shortly!',
  },
  {
    name: 'Open deal',
    color: '#06B6D4',
    order: 4,
    isDefault: true,
    whatsappMessage:
      'Hello {name}! 🎉 We have a customized proposal ready for your shoot on {date}. Let us know when you would like to review!',
  },
  {
    name: 'Confirmed',
    color: '#06b6d4',
    order: 5,
    isDefault: true,
    whatsappMessage:
      'Hi {name}! 🎉 We are delighted to confirm your booking for {date}! Our crew is reserved and ready to create cinematic magic for you.',
  },
  {
    name: 'In Progress',
    color: '#3b82f6',
    order: 6,
    isDefault: true,
    whatsappMessage:
      'Hello {name}! 🎬 Our post-production & editing team is currently working on your footage. We will share teasers/updates with you shortly!',
  },
  {
    name: 'Completed',
    color: '#10b981',
    order: 7,
    isDefault: true,
    whatsappMessage:
      'Hi {name}! ✨ Your deliverables are complete! Thank you so much for choosing us to tell your story. It was an absolute pleasure working with you.',
  },
  {
    name: 'Payment Pending',
    color: '#f97316',
    order: 8,
    isDefault: true,
    whatsappMessage:
      'Hello {name}! 👋 A gentle reminder regarding the pending balance payment for your package. Please let us know once the transfer is done. Thank you!',
  },
  {
    name: 'Cancelled',
    color: '#ef4444',
    order: 9,
    isDefault: true,
    whatsappMessage:
      'Hello {name}. We have updated your event status as cancelled. If you ever need photography or filmmaking services in the future, our studio is always here for you.',
  },
  {
    name: 'On Hold',
    color: '#6b7280',
    order: 10,
    isDefault: true,
    whatsappMessage:
      'Hello {name}! 👋 Your project is currently placed on hold. Whenever you are ready to resume, simply reply to this message!',
  },
];

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true';

    const count = await Status.countDocuments();
    if (count === 0) {
      await Status.insertMany(DEFAULT_STATUSES);
      return NextResponse.json({ message: 'Statuses seeded successfully', seeded: true });
    }

    if (force) {
      // Security: Force re-seeding / template overwriting requires admin credentials
      const { error } = await requireAdmin(request);
      if (error) return error;

      for (const def of DEFAULT_STATUSES) {
        await Status.findOneAndUpdate(
          { name: def.name },
          { $set: { whatsappMessage: def.whatsappMessage } }
        );
      }
      return NextResponse.json({
        message: 'Statuses updated with default WhatsApp templates',
        updated: true,
      });
    }

    return NextResponse.json({ message: 'Already seeded', seeded: false });
  } catch (err: unknown) {
    return handleApiError(err, 'Seed execution failed');
  }
}
