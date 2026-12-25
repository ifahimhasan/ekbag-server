import type { ObjectId } from 'mongodb';

export const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'] as const;
export const STATUSES = ['pending', 'inprogress', 'done', 'canceled'] as const;
export const ROLES = ['donor', 'volunteer', 'admin'] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type Status = (typeof STATUSES)[number];
export type Role = (typeof ROLES)[number];

export interface User {
  _id: ObjectId;
  name: string;
  email: string;
  image?: string | null;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
  role: Role;
  status: 'active' | 'blocked';
  createdAt: Date;
  updatedAt: Date;
}

export interface DonationRequest {
  _id: ObjectId;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  district: string;
  upazila: string;
  hospital: string;
  address: string;
  bloodGroup: BloodGroup;
  donationDate: string; // YYYY-MM-DD
  donationTime: string; // HH:mm, 24 hour
  message: string;
  status: Status;
  donor: { id: string; name: string; email: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Funding {
  _id: ObjectId;
  userId: string;
  name: string;
  email: string;
  amount: number; // taka
  paymentIntentId: string;
  createdAt: Date;
}

export interface Contact {
  _id: ObjectId;
  name: string;
  email: string;
  message: string;
  createdAt: Date;
}
