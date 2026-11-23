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

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;

  const clientsCountBefore = await db.collection('clients').countDocuments();
  console.log(`Current clients in DB: ${clientsCountBefore}`);

  const resClients = await db.collection('clients').deleteMany({});
  console.log(`Deleted ${resClients.deletedCount} clients.`);

  // Clean up client-related activities
  const resActivities = await db.collection('activities').deleteMany({ clientId: { $exists: true } });
  console.log(`Deleted ${resActivities.deletedCount} client activities.`);

  // Clean up client-related payments
  const resPayments = await db.collection('payments').deleteMany({});
  console.log(`Deleted ${resPayments.deletedCount} payments.`);

  // Clean up client-related projects
  const resProjects = await db.collection('projects').deleteMany({});
  console.log(`Deleted ${resProjects.deletedCount} projects.`);

  await mongoose.disconnect();
  console.log('✅ All leads data successfully removed from database.');
}

run().catch((err) => {
  console.error('Error clearing leads:', err);
  process.exit(1);
});
