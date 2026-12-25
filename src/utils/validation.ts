import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { DISTRICTS } from '../data/districts.js';
import { BLOOD_GROUPS } from '../types.js';

export const bloodGroup = z.enum(BLOOD_GROUPS, 'Choose a blood group');

export const isArea = (district: string, upazila: string) =>
  Object.hasOwn(DISTRICTS, district) && DISTRICTS[district]!.includes(upazila);

export const text = (label: string, max: number, min = 2) =>
  z.string(`${label} is required`).trim().min(min, `${label} is too short`).max(max, `${label} is too long`);

export const objectId = z
  .string()
  .refine((id) => ObjectId.isValid(id) && id.length === 24, 'Not found')
  .transform((id) => new ObjectId(id));
