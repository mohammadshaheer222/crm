import Status, { IStatus } from '@/models/Status';

export const DEFAULT_STATUSES = [
  {
    name: 'New',
    color: '#F97316',
    order: 1,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Thank you for reaching out to us. We specialize in premium films & photography. We would love to learn more about your vision for {date}. When is a good time to connect?',
  },
  {
    name: 'Open',
    color: '#3B82F6',
    order: 2,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Following up regarding your inquiry for {date}. Please let us know if you have any questions or package customization requests!',
  },
  {
    name: 'In Progress',
    color: '#EAB308',
    order: 3,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! 👋 We are currently processing your project requirements for {date}. We will update you shortly!',
  },
  {
    name: 'Open deal',
    color: '#06B6D4',
    order: 4,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 🎉 We have a customized proposal ready for your shoot on {date}. Let us know when you would like to review!',
  },
  {
    name: 'Confirmed',
    color: '#06b6d4',
    order: 5,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! 🎉 We are delighted to confirm your booking for {date}! Our crew is reserved and ready to create cinematic magic for you.',
  },
  {
    name: 'In Review',
    color: '#8b5cf6',
    order: 6,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 🎬 Our post-production & editing team is currently working on your footage. We will share teasers/updates with you shortly!',
  },
  {
    name: 'Completed',
    color: '#10b981',
    order: 7,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! ✨ Your deliverables are complete! Thank you so much for choosing us to tell your story. It was an absolute pleasure working with you.',
  },
  {
    name: 'Payment Pending',
    color: '#f97316',
    order: 8,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 A gentle reminder regarding the pending balance payment for your package. Please let us know once the transfer is done. Thank you!',
  },
  {
    name: 'Cancelled',
    color: '#ef4444',
    order: 9,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}. We have updated your event status as cancelled. If you ever need photography or filmmaking services in the future, our studio is always here for you.',
  },
  {
    name: 'On Hold',
    color: '#6b7280',
    order: 10,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Your project is currently placed on hold. Whenever you are ready to resume, simply reply to this message!',
  },
];

export async function ensureDefaultStatuses(): Promise<IStatus[]> {
  try {
    const count = await Status.countDocuments();
    if (count === 0) {
      await Status.insertMany(DEFAULT_STATUSES);
    } else {
      // Ensure all standard default statuses exist in database
      for (const def of DEFAULT_STATUSES) {
        const exists = await Status.findOne({
          name: { $regex: new RegExp(`^${def.name}$`, 'i') },
        });
        if (!exists) {
          const maxOrderDoc = await Status.findOne().sort({ order: -1 }).select('order').lean();
          const nextOrder = (maxOrderDoc?.order || 0) + 1;
          await Status.create({
            name: def.name,
            color: def.color,
            order: nextOrder,
            isDefault: def.isDefault,
            isActive: true,
            whatsappMessage: def.whatsappMessage,
          });
        }
      }
    }
  } catch (err) {
    console.warn('ensureDefaultStatuses warning:', err);
  }
  return Status.find({ isActive: true }).sort({ order: 1 });
}
