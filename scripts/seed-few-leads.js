/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const mongoose = require('mongoose');

let uri = process.env.MONGODB_URI;
if (!uri && fs.existsSync('.env.local')) {
  const content = fs.readFileSync('.env.local', 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('MONGODB_URI=')) {
      uri = trimmed.replace('MONGODB_URI=', '').trim();
      break;
    }
  }
}

if (!uri) {
  console.error('❌ MONGODB_URI not found');
  process.exit(1);
}

const DEFAULT_STATUSES = [
  {
    name: 'New',
    color: '#6366f1',
    order: 1,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Thank you for reaching out to *Reelman Production*. We specialize in premium wedding films & photography. We would love to learn more about your vision for {date}. When is a good time to connect?',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Active',
    color: '#22c55e',
    order: 2,
    isDefault: true,
    isActive: true,
    whatsappMessage: 'Default introductory message',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Pending',
    color: '#f59e0b',
    order: 3,
    isDefault: true,
    isActive: true,
    whatsappMessage: 'Default introductory message',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Follow-up',
    color: '#a855f7',
    order: 4,
    isDefault: true,
    isActive: true,
    whatsappMessage: 'Default introductory message',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Confirmed',
    color: '#06b6d4',
    order: 5,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! 🎉 We are delighted to confirm your booking with *Reelman Production* for {date}! Our crew is reserved and ready to create cinematic magic for you.',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'In Progress',
    color: '#3b82f6',
    order: 6,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 🎬 Our post-production & editing team is currently working on your footage at *Reelman Production*. We will share teasers/updates with you shortly!',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Completed',
    color: '#10b981',
    order: 7,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! ✨ Your deliverables from *Reelman Production* are complete! Thank you so much for choosing us to tell your story. It was an absolute pleasure working with you.',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Payment Pending',
    color: '#f97316',
    order: 8,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 A gentle reminder regarding the pending balance payment for your *Reelman Production* package. Please let us know once the transfer is done. Thank you!',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'Cancelled',
    color: '#ef4444',
    order: 9,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}. We have updated your event status as cancelled. If you ever need photography or filmmaking services in the future, *Reelman Production* is always here for you.',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    name: 'On Hold',
    color: '#64748b',
    order: 10,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Your project with *Reelman Production* is currently placed on hold. Whenever you are ready to resume, simply reply to this message!',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const DEFAULT_DELIVERABLE_MILESTONES = [
  { id: 'del-1', title: 'Raw Footage & Stills Backup', targetDays: 2, status: 'completed' },
  { id: 'del-2', title: 'Instagram 60s Teaser Reel', targetDays: 5, status: 'in-progress' },
  { id: 'del-3', title: 'High-Res Color Graded Photo Selection', targetDays: 14, status: 'pending' },
  { id: 'del-4', title: 'Full Length Cinematic Wedding Film', targetDays: 30, status: 'pending' },
  { id: 'del-5', title: 'Handcrafted Flush Mount Photo Album', targetDays: 45, status: 'pending' },
];

function createInstallments(price, advance) {
  const remaining = Math.max(0, price - advance);
  return [
    {
      id: 'inst-1',
      name: 'Booking Advance (Token)',
      percentage: Math.round((advance / price) * 100) || 30,
      amount: advance,
      status: 'paid',
      paidAt: new Date(),
      paidAmount: advance,
      paymentMethod: 'upi',
    },
    {
      id: 'inst-2',
      name: 'Shoot Day On-Site Balance',
      percentage: 50,
      amount: Math.round(remaining * 0.7),
      status: 'pending',
      paymentMethod: 'upi',
    },
    {
      id: 'inst-3',
      name: 'Final Delivery & Album Handover',
      percentage: 20,
      amount: Math.max(0, remaining - Math.round(remaining * 0.7)),
      status: 'pending',
      paymentMethod: 'bank-transfer',
    },
  ];
}

const FEW_SAMPLE_LEADS = [
  {
    clientId: 'RC-201',
    name: 'Rahul & Sneha Nair',
    phone: '+91 98471 23456',
    email: 'rahul.nair@example.com',
    date: '2026-12-18',
    dates: ['2026-12-18'],
    district: 'Ernakulam',
    location: 'Grand Hyatt Bolgatty, Kochi',
    requirements: ['Wedding Film 4K', 'Pre-Wedding Shoot', 'Drone 4K', 'Candid Stills'],
    packageDetails: 'Signature 3-Day Wedding Cinema with Dual Sony FX3 & Drone Coverage',
    workPrice: 120000,
    advancePaid: 40000,
    paymentStatus: 'advance-received',
    preferredStatus: 'New',
  },
  {
    clientId: 'RC-202',
    name: 'Dr. Vikram & Pooja Menon',
    phone: '+91 94470 56789',
    email: 'vikram.menon@example.com',
    date: '2027-01-10',
    dates: ['2027-01-10'],
    district: 'Thiruvananthapuram',
    location: 'Uday Samudra Leisure Beach Resort, Kovalam',
    requirements: ['Traditional Video', 'Candid Photography', 'Luxe Album', 'Teaser Reel'],
    packageDetails: 'Luxury Beachside Destination Wedding Photography',
    workPrice: 95000,
    advancePaid: 35000,
    paymentStatus: 'advance-received',
    preferredStatus: 'Open',
  },
  {
    clientId: 'RC-203',
    name: 'Arjun & Divya Pillai',
    phone: '+91 97452 34567',
    email: 'arjun.pillai@example.com',
    date: '2027-02-05',
    dates: ['2027-02-05'],
    district: 'Kozhikode',
    location: 'The Gateway Hotel Marine Drive, Calicut',
    requirements: ['Instagram Reels', 'Live Streaming', 'Full Day Coverage', 'Candid Stills'],
    packageDetails: 'Complete Modern Wedding Storytelling & Same-Day Teaser',
    workPrice: 85000,
    advancePaid: 30000,
    paymentStatus: 'advance-received',
    preferredStatus: 'In Progress',
  },
  {
    clientId: 'RC-204',
    name: 'Gautham & Ananya Sharma',
    phone: '+91 98950 67890',
    email: 'gautham.sharma@example.com',
    date: '2027-02-14',
    dates: ['2027-02-14'],
    district: 'Thrissur',
    location: 'Lulu International Convention Centre, Thrissur',
    requirements: ['Drone 4K', 'Pre-Wedding Shoot', 'LED Wall Visuals', 'Teaser Reel'],
    packageDetails: 'Valentine Royal Wedding Shoot with FX6 Cinematography',
    workPrice: 150000,
    advancePaid: 60000,
    paymentStatus: 'advance-received',
    preferredStatus: 'Open deal',
  },
  {
    clientId: 'RC-205',
    name: 'Karthik & Meera Iyer',
    phone: '+91 94961 12345',
    email: 'karthik.meera@example.com',
    date: '2026-12-28',
    dates: ['2026-12-28'],
    district: 'Alappuzha',
    location: 'Ramada by Wyndham & Lake Palace Resort',
    requirements: ['Backwater Houseboat Shoot', 'Candid Stills', 'Drone 4K'],
    packageDetails: 'Alleppey Backwater Destination Pre-Wedding & Evening Reception',
    workPrice: 75000,
    advancePaid: 75000,
    paymentStatus: 'fully-paid',
    preferredStatus: 'Confirmed',
  },
];

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, dbName: 'crm' });
  const db = mongoose.connection.db;

  // 1. Ensure default statuses exist
  let statuses = await db.collection('statuses').find({ isActive: true }).sort({ order: 1 }).toArray();
  if (statuses.length === 0) {
    console.log('Inserting default statuses into database...');
    await db.collection('statuses').insertMany(DEFAULT_STATUSES);
    statuses = await db.collection('statuses').find({ isActive: true }).sort({ order: 1 }).toArray();
    console.log(`✓ Inserted ${statuses.length} default statuses.`);
  }

  const statusMap = new Map(statuses.map((s) => [s.name.toLowerCase().trim(), s._id]));
  const defaultStatusId = statuses[0]._id;

  // 2. Prepare sample lead documents
  const docs = FEW_SAMPLE_LEADS.map((lead) => {
    const statusId = statusMap.get(lead.preferredStatus.toLowerCase().trim()) || defaultStatusId;
    return {
      clientId: lead.clientId,
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      date: lead.date,
      dates: lead.dates,
      district: lead.district,
      location: lead.location,
      requirements: lead.requirements,
      packageDetails: lead.packageDetails,
      workPrice: lead.workPrice,
      advancePaid: lead.advancePaid,
      paymentStatus: lead.paymentStatus,
      status: statusId,
      statusHistory: [
        {
          status: statusId.toString(),
          statusName: lead.preferredStatus,
          changedAt: new Date(),
        },
      ],
      deliverables: DEFAULT_DELIVERABLE_MILESTONES,
      installments: createInstallments(lead.workPrice, lead.advancePaid),
      notes: [
        {
          content: `Inquiry recorded for ${lead.location}. Preferred services: ${lead.requirements.join(', ')}.`,
          createdAt: new Date(),
        },
      ],
      isArchived: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  });

  const res = await db.collection('clients').insertMany(docs);
  console.log(`✅ Successfully seeded ${res.insertedCount} sample leads into MongoDB Atlas!`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
