import { MongoClient } from 'mongodb';
import { env } from './env.js';
import type { Contact, DonationRequest, Funding, User } from '../types.js';

// One client for the whole process, so a warm serverless instance reuses the same pool.
export const client = new MongoClient(env.MONGODB_URI, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 8000,
});

export const db = client.db(env.DB_NAME);

export const users = db.collection<User>('user'); // created by Better Auth
export const donationRequests = db.collection<DonationRequest>('donationRequests');
export const fundings = db.collection<Funding>('fundings');
export const contacts = db.collection<Contact>('contacts');

/**
 * Call this before the first query of a request. It costs nothing while the connection is open.
 * When a first connection fails, the driver keeps the closed one and every later query fails with
 * "Topology is closed". Only connect() makes a new one, so try it twice before giving up.
 */
export async function connect() {
  try {
    await client.connect();
  } catch (error) {
    console.warn('MongoDB did not answer, trying once more:', error instanceof Error ? error.message : error);
    await client.connect();
  }
}

let indexes: Promise<unknown> | undefined;

export function ensureIndexes() {
  // Better Auth makes its own unique index on the email.
  indexes ??= Promise.all([
    users.createIndex({ district: 1, upazila: 1, bloodGroup: 1 }),
    donationRequests.createIndex({ requesterId: 1, createdAt: -1 }),
    donationRequests.createIndex({ status: 1, donationDate: 1 }),
    fundings.createIndex({ paymentIntentId: 1 }, { unique: true }),
    fundings.createIndex({ createdAt: -1 }),
  ]).catch((error) => {
    indexes = undefined; // try again on the next request
    throw error;
  });
  return indexes;
}
