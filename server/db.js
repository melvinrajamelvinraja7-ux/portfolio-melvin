import mongoose from 'mongoose';

const DEFAULT_DB_NAME = 'portfolio';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not set in .env.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB_NAME?.trim() || DEFAULT_DB_NAME,
    serverSelectionTimeoutMS: 12000,
    maxPoolSize: 10,
  });

  console.log('Connected to MongoDB Atlas');
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

