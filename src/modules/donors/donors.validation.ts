import { z } from 'zod';
import { bloodGroup } from '../../utils/validation.js';

const flag = z.enum(['true', 'false']).default('false').transform((value) => value === 'true');

export const searchQuery = z.object({
  bloodGroup,
  district: z.string().min(1, 'Choose a district'),
  upazila: z.string().min(1, 'Choose an upazila'),
  /** true also returns every other group that is safe for this patient */
  matching: flag,
});

export const reachQuery = z.object({ bloodGroup, district: z.string().min(1) });
