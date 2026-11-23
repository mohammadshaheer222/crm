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

const NEW_STATUSES = [
  {
    name: 'New',
    color: '#6366f1',
    order: 1,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Thank you for reaching out to *Reelman Production*. We specialize in premium wedding films & photography. We would love to learn more about your vision for {date}. When is a good time to connect?',
  },
  {
    name: 'Active',
    color: '#22c55e',
    order: 2,
    isDefault: true,
    isActive: true,
    whatsappMessage: 'Default introductory message',
  },
  {
    name: 'Pending',
    color: '#f59e0b',
    order: 3,
    isDefault: true,
    isActive: true,
    whatsappMessage: 'Default introductory message',
  },
  {
    name: 'Follow-up',
    color: '#a855f7',
    order: 4,
    isDefault: true,
    isActive: true,
    whatsappMessage: 'Default introductory message',
  },
  {
    name: 'Confirmed',
    color: '#06b6d4',
    order: 5,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! 🎉 We are delighted to confirm your booking with *Reelman Production* for {date}! Our crew is reserved and ready to create cinematic magic for you.',
  },
  {
    name: 'In Progress',
    color: '#3b82f6',
    order: 6,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 🎬 Our post-production & editing team is currently working on your footage at *Reelman Production*. We will share teasers/updates with you shortly!',
  },
  {
    name: 'Completed',
    color: '#10b981',
    order: 7,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! ✨ Your deliverables from *Reelman Production* are complete! Thank you so much for choosing us to tell your story. It was an absolute pleasure working with you.',
  },
  {
    name: 'Payment Pending',
    color: '#f97316',
    order: 8,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 A gentle reminder regarding the pending balance payment for your *Reelman Production* package. Please let us know once the transfer is done. Thank you!',
  },
  {
    name: 'Cancelled',
    color: '#ef4444',
    order: 9,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}. We have updated your event status as cancelled. If you ever need photography or filmmaking services in the future, *Reelman Production* is always here for you.',
  },
  {
    name: 'On Hold',
    color: '#64748b',
    order: 10,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Your project with *Reelman Production* is currently placed on hold. Whenever you are ready to resume, simply reply to this message!',
  },
];

async function resetCleanStatuses() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri, { dbName: 'crm', serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;

  const statusesCol = db.collection('statuses');
  const clientsCol = db.collection('clients');

  // Fetch current clients to preserve their stage mappings
  const existingClients = await clientsCol.find().toArray();
  const existingStatuses = await statusesCol.find().toArray();
  const oldIdToName = new Map();
  existingStatuses.forEach((s) => {
    oldIdToName.set(String(s._id), s.name);
  });

  console.log(`Found ${existingStatuses.length} statuses. Wiping completely...`);
  await statusesCol.deleteMany({});

  console.log('Inserting ONLY the 10 new statuses sequentially...');
  const insertedStatuses = [];
  for (const item of NEW_STATUSES) {
    const doc = {
      ...item,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const res = await statusesCol.insertOne(doc);
    insertedStatuses.push({
      _id: res.insertedId,
      ...doc,
    });
  }

  console.log(`Inserted ${insertedStatuses.length} clean statuses in strict order 1-10:`);
  insertedStatuses.forEach((s) => {
    console.log(`  #${s.order}: ${s.name} (${s.color}) -> ID: ${s._id}`);
  });

  const nameToNewStatus = new Map();
  insertedStatuses.forEach((s) => {
    nameToNewStatus.set(s.name.toLowerCase().trim(), s);
  });

  const ALIAS_MAP = {
    open: 'active',
    'open deal': 'follow-up',
    'in review': 'in progress',
    'in process': 'in progress',
    dead: 'cancelled',
  };

  // Remap all clients to point to the new clean Status ObjectIds
  console.log('Updating client records with new status IDs...');
  let updatedClients = 0;
  for (const client of existingClients) {
    let oldStatusName = '';
    if (client.status) {
      if (typeof client.status === 'object' && client.status !== null) {
        oldStatusName = client.status.name || '';
      } else {
        oldStatusName = oldIdToName.get(String(client.status)) || '';
      }
    }

    let targetKey = (oldStatusName || '').toLowerCase().trim();
    if (ALIAS_MAP[targetKey]) {
      targetKey = ALIAS_MAP[targetKey];
    }

    let resolved = nameToNewStatus.get(targetKey);
    if (!resolved) {
      // Map based on client name or default to 'New'
      const cName = (client.name || '').toLowerCase();
      if (cName.includes('vikram') || cName.includes('pooja')) {
        resolved = nameToNewStatus.get('active');
      } else if (cName.includes('gautham') || cName.includes('ananya')) {
        resolved = nameToNewStatus.get('follow-up');
      } else if (cName.includes('arjun') || cName.includes('divya')) {
        resolved = nameToNewStatus.get('in progress');
      } else if (cName.includes('karthik') || cName.includes('meera')) {
        resolved = nameToNewStatus.get('confirmed');
      } else {
        resolved = nameToNewStatus.get('new');
      }
    }

    await clientsCol.updateOne(
      { _id: client._id },
      {
        $set: {
          status: resolved._id,
          updatedAt: new Date(),
        },
      }
    );
    console.log(`  Client "${client.name}" -> Status: "${resolved.name}" (${resolved._id})`);
    updatedClients++;
  }

  console.log(`\nAll ${updatedClients} clients successfully remapped.`);
  await mongoose.disconnect();
  console.log('Done!');
}

resetCleanStatuses().catch((err) => {
  console.error('Reset failed:', err);
  process.exit(1);
});
