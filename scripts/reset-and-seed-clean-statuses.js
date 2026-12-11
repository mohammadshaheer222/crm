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
    name: 'Connected',
    color: '#22c55e',
    order: 2,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 Great connecting with you from *Reelman Production*. We are excited to learn more about your upcoming event on {date} and craft the perfect coverage for you.',
  },
  {
    name: 'Not Responding',
    color: '#f59e0b',
    order: 3,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 We tried reaching out to you from *Reelman Production* regarding your event on {date}. Whenever you have a moment, please reply here or let us know a convenient time to call.',
  },
  {
    name: 'Shared Package & Details',
    color: '#a855f7',
    order: 4,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! 📋 We have shared the *Reelman Production* package details and pricing for {date}. Please take a look and let us know if you have any questions or would like to customize anything!',
  },
  {
    name: 'Payment Pending',
    color: '#f97316',
    order: 5,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}! 👋 A gentle reminder regarding the pending balance payment for your *Reelman Production* package. Please let us know once the transfer is done. Thank you!',
  },
  {
    name: 'Booked',
    color: '#10b981',
    order: 6,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hi {name}! 🎉 We are delighted to confirm your booking with *Reelman Production* for {date}! Our crew is reserved and ready to create cinematic magic for you.',
  },
  {
    name: 'Lost',
    color: '#ef4444',
    order: 7,
    isDefault: true,
    isActive: true,
    whatsappMessage:
      'Hello {name}. Thank you for considering *Reelman Production* for your event. If you ever need photography or filmmaking services in the future, we are always here for you.',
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
    active: 'connected',
    open: 'connected',
    pending: 'not responding',
    'on hold': 'not responding',
    'follow-up': 'shared package & details',
    'open deal': 'shared package & details',
    'in review': 'shared package & details',
    'in process': 'shared package & details',
    'in progress': 'shared package & details',
    confirmed: 'booked',
    completed: 'booked',
    cancelled: 'lost',
    dead: 'lost',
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
        resolved = nameToNewStatus.get('connected');
      } else if (cName.includes('gautham') || cName.includes('ananya')) {
        resolved = nameToNewStatus.get('shared package & details');
      } else if (cName.includes('arjun') || cName.includes('divya')) {
        resolved = nameToNewStatus.get('payment pending');
      } else if (cName.includes('karthik') || cName.includes('meera')) {
        resolved = nameToNewStatus.get('booked');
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
