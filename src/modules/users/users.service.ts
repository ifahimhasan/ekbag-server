import type { ObjectId, WithId } from 'mongodb';
import type { z } from 'zod';
import { users } from '../../config/db.js';
import type { Role, User } from '../../types.js';
import { HttpError } from '../../utils/http-error.js';
import { paged } from '../../utils/pagination.js';
import type { profileBody, userListQuery } from './users.validation.js';

export const toUser = (user: WithId<User>) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  image: user.image ?? null,
  bloodGroup: user.bloodGroup,
  district: user.district,
  upazila: user.upazila,
  role: user.role,
  status: user.status,
});

export async function listUsers({ page, limit, status }: z.infer<typeof userListQuery>) {
  const filter = status ? { status } : {};
  const [items, total, active, blocked] = await Promise.all([
    users
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    users.countDocuments(filter),
    users.countDocuments({ status: 'active' }),
    users.countDocuments({ status: 'blocked' }),
  ]);
  return { ...paged(items.map(toUser), total, page, limit), counts: { all: active + blocked, active, blocked } };
}

export async function updateProfile(user: User, { image, ...body }: z.infer<typeof profileBody>) {
  const updated = await users.findOneAndUpdate(
    { _id: user._id },
    { $set: { ...body, ...(image === undefined ? {} : { image: image || null }), updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(404, 'This account no longer exists');
  return toUser(updated);
}

async function change(admin: User, id: ObjectId, set: Partial<User>) {
  // Stops an admin from locking themselves out by accident.
  if (admin._id.equals(id)) throw new HttpError(400, 'You cannot change your own role or status');
  const updated = await users.findOneAndUpdate(
    { _id: id },
    { $set: { ...set, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(404, 'This user no longer exists');
  return toUser(updated);
}

export const setStatus = (admin: User, id: ObjectId, status: User['status']) => change(admin, id, { status });
export const setRole = (admin: User, id: ObjectId, role: Role) => change(admin, id, { role });
