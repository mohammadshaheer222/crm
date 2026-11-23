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

const REMAP_NAMES = {
  open: 'Active',
  'open deal': 'Follow-up',
  'in review': 'In Progress',
  'in process': 'In Progress',
  dead: 'Cancelled',
};

async function migrate() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri, { dbName: 'crm', serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;

  const statusesCol = db.collection('statuses');
  const clientsCol = db.collection('clients');

  console.log('Fetching existing statuses...');
  const existingStatuses = await statusesCol.find().toArray();
  console.log(`Found ${existingStatuses.length} existing statuses.`);

  // Upsert or create each of the 10 target statuses
  const statusMapByName = new Map();

  for (const target of NEW_STATUSES) {
    const existing = existingStatuses.find(
      (s) => s.name && s.name.toLowerCase().trim() === target.name.toLowerCase().trim()
    );

    if (existing) {
      await statusesCol.updateOne(
        { _id: existing._id },
        {
          $set: {
            name: target.name,
            color: target.color,
            order: target.order,
            isDefault: target.isDefault,
            isActive: true,
            whatsappMessage: target.whatsappMessage,
            updatedAt: new Date(),
          },
        }
      );
      statusMapByName.set(target.name.toLowerCase().trim(), {
        _id: existing._id,
        ...target,
      });
      console.log(`Updated status: ${target.name} (#${target.order})`);
    } else {
      const insertRes = await statusesCol.insertOne({
        ...target,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      statusMapByName.set(target.name.toLowerCase().trim(), {
        _id: insertRes.insertedId,
        ...target,
      });
      console.log(`Created status: ${target.name} (#${target.order})`);
    }
  }

  // Also map old names (like 'open' -> 'active') to the corresponding target status document
  const oldIdToNewStatus = new Map();
  for (const s of existingStatuses) {
    const lower = (s.name || '').toLowerCase().trim();
    if (REMAP_NAMES[lower]) {
      const targetNameLower = REMAP_NAMES[lower].toLowerCase().trim();
      const targetStatus = statusMapByName.get(targetNameLower);
      if (targetStatus) {
        oldIdToNewStatus.set(String(s._id), targetStatus);
      }
    }
  }

  // Delete any statuses not in the target 10
  const allowedNames = new Set(NEW_STATUSES.map((s) => s.name.toLowerCase().trim()));
  const removedResult = await statusesCol.deleteMany({
    name: { $nin: NEW_STATUSES.map((s) => s.name) },
  });
  console.log(`Deleted ${removedResult.deletedCount} deprecated status documents.`);

  // Remap existing clients
  console.log('Checking and remapping clients...');
  const clients = await clientsCol.find().toArray();
  let updatedClientsCount = 0;

  for (const client of clients) {
    let clientStatusName = '';
    let clientStatusId = '';

    if (client.status) {
      if (typeof client.status === 'object') {
        clientStatusName = client.status.name || '';
        clientStatusId = String(client.status._id || '');
      } else {
        clientStatusId = String(client.status);
      }
    }

    let resolvedStatus = null;

    // Check old id mapping
    if (clientStatusId && oldIdToNewStatus.has(clientStatusId)) {
      resolvedStatus = oldIdToNewStatus.get(clientStatusId);
    }

    // Check client status name remapping
    if (!resolvedStatus && clientStatusName) {
      const lower = clientStatusName.toLowerCase().trim();
      if (REMAP_NAMES[lower]) {
        resolvedStatus = statusMapByName.get(REMAP_NAMES[lower].toLowerCase().trim());
      } else if (statusMapByName.has(lower)) {
        resolvedStatus = statusMapByName.get(lower);
      }
    }

    // If still not resolved, check if statusId matches a current target status
    if (!resolvedStatus && clientStatusId) {
      for (const st of statusMapByName.values()) {
        if (String(st._id) === clientStatusId) {
          resolvedStatus = st;
          break;
        }
      }
    }

    // Default fallback to 'New'
    if (!resolvedStatus) {
      resolvedStatus = statusMapByName.get('new');
    }

    if (resolvedStatus) {
      await clientsCol.updateOne(
        { _id: client._id },
        {
          $set: {
            status: resolvedStatus._id,
            updatedAt: new Date(),
          },
        }
      );
      updatedClientsCount++;
    }
  }

  console.log(`Remapped/verified ${updatedClientsCount} client records.`);

  // Print final list of statuses
  const finalStatuses = await statusesCol.find().sort({ order: 1 }).toArray();
  console.log('\n=== FINAL ACTIVE STATUSES ===');
  finalStatuses.forEach((s) => {
    console.log(
      `Order #${s.order}: ${s.name} | Color: ${s.color} | Msg: ${s.whatsappMessage.substring(0, 50)}...`
    );
  });

  await mongoose.disconnect();
  console.log('\nMigration completed successfully!');
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
