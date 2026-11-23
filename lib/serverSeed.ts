import ClientModel from '@/models/Client';
import StatusModel from '@/models/Status';
import UserModel from '@/models/User';
import { DEFAULT_DELIVERABLE_MILESTONES, createDefaultInstallments } from '@/types';
import { SAMPLE_SCREENSHOT_LEADS } from './sampleLeads';

/**
 * Automatically seeds demo leads into MongoDB Atlas if database is completely empty.
 * Matches them to active Statuses from database so every card is 100% persisted and interactive.
 */
export async function seedSampleClientsIfEmpty(): Promise<boolean> {
  try {
    const count = await ClientModel.countDocuments();
    if (count > 0) return false;

    const statuses = await StatusModel.find().sort({ order: 1 });
    const user = await UserModel.findOne();
    const creatorId = user?._id;

    if (!statuses || statuses.length === 0) return false;

    const docsToInsert = SAMPLE_SCREENSHOT_LEADS.map((lead, idx) => {
      // Pick appropriate status from DB
      const targetStatus = statuses[idx % statuses.length];
      return {
        clientId: lead.clientId,
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        status: targetStatus._id,
        date: lead.date,
        dates: lead.date ? [lead.date] : [],
        district: lead.district,
        location: lead.location,
        workPrice: lead.workPrice || 50000,
        advancePaid: lead.advancePaid || 15000,
        paymentStatus: lead.paymentStatus || 'advance-received',
        packageDetails: lead.packageDetails,
        requirements: lead.requirements || [],
        deliverables: lead.deliverables || DEFAULT_DELIVERABLE_MILESTONES,
        installments: lead.installments || createDefaultInstallments(lead.workPrice || 50000, lead.advancePaid || 15000),
        notes: (lead.notes || []).map((n) => ({
          content: n.content,
          createdBy: creatorId,
          createdAt: new Date(),
        })),
        createdBy: creatorId,
        isArchived: false,
      };
    });

    await ClientModel.insertMany(docsToInsert);
    return true;
  } catch (err) {
    console.error('Error auto-seeding clients:', err);
    return false;
  }
}
