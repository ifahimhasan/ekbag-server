import { z } from 'zod';
import { STATUSES } from '../../types.js';
import { dhakaDate } from '../../utils/date.js';
import { pageQuery } from '../../utils/pagination.js';
import { bloodGroup, isArea, text } from '../../utils/validation.js';

const fields = z.object({
  recipientName: text('Recipient name', 80),
  district: z.string(),
  upazila: z.string(),
  hospital: text('Hospital name', 120),
  address: text('Full address', 200),
  bloodGroup,
  donationDate: z.iso.date('Choose a donation date'),
  donationTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a donation time'),
  message: text('The reason', 1000, 10),
});

const inArea = (body: { district: string; upazila: string }) => isArea(body.district, body.upazila);
const areaError = { message: 'Choose an upazila', path: ['upazila'] };

export const updateBody = fields.refine(inArea, areaError);

export const createBody = fields.refine(inArea, areaError).refine((body) => body.donationDate >= dhakaDate(), {
  message: 'The donation date has passed',
  path: ['donationDate'],
});

const status = z.enum(STATUSES).optional().catch(undefined);

export const listQuery = z.object({ ...pageQuery, status });

export const publicQuery = z.object({
  ...pageQuery,
  /** The visitor's own blood group. Shows only patients this group is safe for. */
  bloodGroup: bloodGroup.optional().catch(undefined),
  district: z.string().max(40).optional(),
});

export const statusBody = z.object({ status: z.enum(STATUSES) });
