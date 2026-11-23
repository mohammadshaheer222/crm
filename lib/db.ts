import mongoose from 'mongoose';

// Ensure all Mongoose models are registered for populate references
import '@/models/User';
import '@/models/Status';
import '@/models/Client';
import '@/models/Activity';
import '@/models/Package';
import '@/models/Payment';
import '@/models/Project';
import '@/models/Requirement';

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable');
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongoose || { conn: null, promise: null };

if (!global.mongoose) {
  global.mongoose = cached;
}

export async function connectDB() {
  // Re-use active, healthy connection if available
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  // If connection is in progress, wait for it
  if (mongoose.connection.readyState === 2 && cached.promise) {
    cached.conn = await cached.promise;
    return cached.conn;
  }

  // Serverless and cloud Atlas optimized connection options
  const opts: mongoose.ConnectOptions = {
    bufferCommands: false,
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 8000,
    socketTimeoutMS: 30000,
    autoIndex: false, // Never block runtime queries checking Atlas indexes
    dbName: 'crm',
  };

  cached.promise = mongoose.connect(MONGODB_URI, opts).then((m) => {
    cached.conn = m;
    return m;
  });

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    cached.conn = null;
    throw e;
  }

  return cached.conn;
}
