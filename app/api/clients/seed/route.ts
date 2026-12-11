import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import Activity from '@/models/Activity';
import { requireAuth } from '@/lib/apiMiddleware';
import { handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';
import { generateId } from '@/lib/utils';
import { DEFAULT_DELIVERABLE_MILESTONES, createDefaultInstallments } from '@/types';
import { ensureDefaultStatuses } from '@/lib/defaultStatuses';
import { getTenantId } from '@/lib/tenant';

const FEW_SAMPLE_LEADS = [
  {
    name: 'Rahul & Sneha Nair',
    phone: '+91 98471 23456',
    email: 'rahul.nair@example.com',
    date: '2026-12-18',
    district: 'Ernakulam',
    location: 'Grand Hyatt Bolgatty, Kochi',
    requirements: ['Wedding Film 4K', 'Pre-Wedding Shoot', 'Drone 4K', 'Candid Stills'],
    packageDetails: 'Signature 3-Day Wedding Cinema with Dual Sony FX3 & Drone Coverage',
    workPrice: 120000,
    advancePaid: 40000,
    paymentStatus: 'advance-received' as const,
    preferredStatus: 'New',
  },
  {
    name: 'Dr. Vikram & Pooja Menon',
    phone: '+91 94470 56789',
    email: 'vikram.menon@example.com',
    date: '2027-01-10',
    district: 'Thiruvananthapuram',
    location: 'Uday Samudra Leisure Beach Resort, Kovalam',
    requirements: ['Traditional Video', 'Candid Photography', 'Luxe Album', 'Teaser Reel'],
    packageDetails: 'Luxury Beachside Destination Wedding Photography',
    workPrice: 95000,
    advancePaid: 35000,
    paymentStatus: 'advance-received' as const,
    preferredStatus: 'Connected',
  },
  {
    name: 'Arjun & Divya Pillai',
    phone: '+91 97452 34567',
    email: 'arjun.pillai@example.com',
    date: '2027-02-05',
    district: 'Kozhikode',
    location: 'The Gateway Hotel Marine Drive, Calicut',
    requirements: ['Instagram Reels', 'Live Streaming', 'Full Day Coverage', 'Candid Stills'],
    packageDetails: 'Complete Modern Wedding Storytelling & Same-Day Teaser',
    workPrice: 85000,
    advancePaid: 30000,
    paymentStatus: 'advance-received' as const,
    preferredStatus: 'Payment Pending',
  },
  {
    name: 'Gautham & Ananya Sharma',
    phone: '+91 98950 67890',
    email: 'gautham.sharma@example.com',
    date: '2027-02-14',
    district: 'Thrissur',
    location: 'Lulu International Convention Centre, Thrissur',
    requirements: ['Drone 4K', 'Pre-Wedding Shoot', 'LED Wall Visuals', 'Teaser Reel'],
    packageDetails: 'Valentine Royal Wedding Shoot with FX6 Cinematography',
    workPrice: 150000,
    advancePaid: 60000,
    paymentStatus: 'advance-received' as const,
    preferredStatus: 'Shared Package & Details',
  },
  {
    name: 'Karthik & Meera Iyer',
    phone: '+91 94961 12345',
    email: 'karthik.meera@example.com',
    date: '2026-12-28',
    district: 'Alappuzha',
    location: 'Ramada by Wyndham & Lake Palace Resort',
    requirements: ['Backwater Houseboat Shoot', 'Candid Stills', 'Drone 4K'],
    packageDetails: 'Alleppey Backwater Destination Pre-Wedding & Evening Reception',
    workPrice: 75000,
    advancePaid: 75000,
    paymentStatus: 'fully-paid' as const,
    preferredStatus: 'Booked',
  },
];

async function seedFewSampleLeads(tenantId: string, userId?: string) {
  await connectDB();
  const statuses = await ensureDefaultStatuses(tenantId);
  if (!statuses || statuses.length === 0) {
    throw new Error('No statuses available to attach leads');
  }

  const statusMap = new Map(statuses.map((s) => [s.name.toLowerCase().trim(), s]));
  const defaultStatus = statuses[0];

  const docsToInsert = FEW_SAMPLE_LEADS.map((lead, idx) => {
    const targetStatus = statusMap.get(lead.preferredStatus.toLowerCase().trim()) || statuses[idx % statuses.length] || defaultStatus;
    const clientId = generateId('RC');
    const numericPrice = lead.workPrice;
    const numericAdvance = lead.advancePaid;

    return {
      clientId,
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      date: lead.date,
      dates: [lead.date],
      district: lead.district,
      location: lead.location,
      requirements: lead.requirements,
      packageDetails: lead.packageDetails,
      workPrice: numericPrice,
      advancePaid: numericAdvance,
      paymentStatus: lead.paymentStatus,
      status: targetStatus._id,
      statusHistory: [
        {
          status: targetStatus._id.toString(),
          statusName: targetStatus.name,
          changedAt: new Date(),
        },
      ],
      deliverables: DEFAULT_DELIVERABLE_MILESTONES,
      installments: createDefaultInstallments(numericPrice, numericAdvance),
      notes: [
        {
          content: `Inquiry recorded for ${lead.location}. Preferences: ${lead.requirements.join(', ')}.`,
          createdAt: new Date(),
        },
      ],
      createdBy: userId || undefined,
      tenantId,
      isArchived: false,
    };
  });

  const createdClients = await Client.insertMany(docsToInsert);

  // Create activities
  for (const c of createdClients) {
    if (userId) {
      await Activity.create({
        clientId: c._id,
        userId,
        tenantId,
        action: 'client_created',
        description: `Sample lead "${c.name}" added`,
      }).catch(() => null);
    }
  }

  invalidateCache();
  return createdClients;
}

export async function GET(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  try {
    const clients = await seedFewSampleLeads(getTenantId(user), user?.userId);
    return NextResponse.json({
      success: true,
      message: `Added ${clients.length} sample leads.`,
      count: clients.length,
      data: clients,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to add sample leads');
  }
}

export async function POST(request: NextRequest) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  try {
    const clients = await seedFewSampleLeads(getTenantId(user), user?.userId);
    return NextResponse.json({
      success: true,
      message: `Added ${clients.length} sample leads.`,
      count: clients.length,
      data: clients,
    });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to add sample leads');
  }
}
