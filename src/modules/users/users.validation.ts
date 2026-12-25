import { z } from 'zod';
import { ROLES } from '../../types.js';
import { pageQuery } from '../../utils/pagination.js';
import { bloodGroup, isArea, text } from '../../utils/validation.js';

export const profileBody = z
  .object({
    name: text('Name', 60),
    image: z.union([z.url({ protocol: /^https$/ }), z.literal('')]).optional(),
    bloodGroup,
    district: z.string(),
    upazila: z.string(),
  })
  .refine((body) => isArea(body.district, body.upazila), { message: 'Choose an upazila', path: ['upazila'] });

export const userListQuery = z.object({
  ...pageQuery,
  status: z.enum(['active', 'blocked']).optional().catch(undefined),
});

export const statusBody = z.object({ status: z.enum(['active', 'blocked']) });
export const roleBody = z.object({ role: z.enum(ROLES).exclude(['donor']) });
