import type { z } from 'zod';
import { users } from '../../config/db.js';
import { donorsFor } from '../../utils/blood.js';
import type { reachQuery, searchQuery } from './donors.validation.js';

const activeDonor = { role: 'donor', status: 'active' } as const;

/** Public search, so it never returns an email address. */
export async function searchDonors({ bloodGroup, district, upazila, matching }: z.infer<typeof searchQuery>) {
  const groups = matching ? donorsFor(bloodGroup) : [bloodGroup];
  const found = await users
    .find({ ...activeDonor, district, upazila, bloodGroup: { $in: groups } })
    .project<{ _id: unknown; name: string; image?: string; bloodGroup: string; district: string; upazila: string }>({
      name: 1,
      image: 1,
      bloodGroup: 1,
      district: 1,
      upazila: 1,
    })
    .sort({ name: 1 })
    .limit(200)
    .toArray();
  return found.map(({ _id, ...donor }) => ({ id: String(_id), ...donor, image: donor.image ?? null }));
}

/** How many donors in a district can answer a request. */
export async function countReach({ bloodGroup, district }: z.infer<typeof reachQuery>) {
  const groups = donorsFor(bloodGroup);
  return { groups, count: await users.countDocuments({ ...activeDonor, district, bloodGroup: { $in: groups } }) };
}
