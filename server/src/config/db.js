import mongoose from 'mongoose';

import { env } from './env.js';

mongoose.set('strictQuery', true);

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});
mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

export async function connectDB() {
  const connection = await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 10_000,
    family: 4, // prefer IPv4 — avoids slow IPv6 fallbacks on some local setups
  });
  console.log(
    `MongoDB connected: ${connection.connection.host}/${connection.connection.name}`,
  );
  return connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

export default connectDB;
