import mongoose from 'mongoose';

let db = null;

export async function connectMongo() {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/openlib';
    await mongoose.connect(mongoUri);
    db = mongoose.connection.db;
    console.log('✅ MongoDB connected');
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    throw err;
  }
}

export function getDb() {
  if (!db) {
    throw new Error('Database not connected. Call connectMongo() first.');
  }
  return db;
}

export default mongoose;
