import type { Filter, ObjectId, WithId } from 'mongodb';
import type { z } from 'zod';
import { donationRequests } from '../../config/db.js';
import { type DonationRequest, STATUSES, type Status, type User } from '../../types.js';
import { patientsFor } from '../../utils/blood.js';
import { dhakaDate } from '../../utils/date.js';
import { HttpError } from '../../utils/http-error.js';
import { paged } from '../../utils/pagination.js';
import type { createBody, listQuery, publicQuery, updateBody } from './requests.validation.js';

type Row = WithId<DonationRequest>;

const isStaff = (user: User) => user.role !== 'donor';
const owns = (user: User, request: DonationRequest) => request.requesterId === user._id.toString();
const canManage = (user: User, request: DonationRequest) => user.role === 'admin' || owns(user, request);

/** What anyone can see, without contact details. */
const toCard = (row: Row) => ({
  id: row._id.toString(),
  recipientName: row.recipientName,
  district: row.district,
  upazila: row.upazila,
  bloodGroup: row.bloodGroup,
  donationDate: row.donationDate,
  donationTime: row.donationTime,
  status: row.status,
});

/** The donor's email shows only while the request is in progress, as the donor was promised. */
const toRow = (row: Row) => ({
  ...toCard(row),
  donor: row.donor && {
    name: row.donor.name,
    email: row.status === 'inprogress' ? row.donor.email : null,
  },
});

function toDetails(row: Row, viewer: User) {
  const isDonor = row.donor?.id === viewer._id.toString();
  const seesDonor = isDonor || owns(viewer, row) || isStaff(viewer);
  return {
    ...toRow(row),
    donor: seesDonor ? toRow(row).donor : null,
    hospital: row.hospital,
    address: row.address,
    message: row.message,
    requesterName: row.requesterName,
    requesterEmail: row.requesterEmail,
    isMine: owns(viewer, row),
    isDonor,
    canManage: canManage(viewer, row),
  };
}

async function find(id: ObjectId) {
  const row = await donationRequests.findOne({ _id: id });
  if (!row) throw new HttpError(404, 'This request no longer exists');
  return row;
}

/** Pending requests, most urgent first. Dates that have passed go to the end. */
export async function listOpen({ page, limit, bloodGroup, district }: z.infer<typeof publicQuery>) {
  const filter: Filter<DonationRequest> = { status: 'pending' };
  if (bloodGroup) filter.bloodGroup = { $in: patientsFor(bloodGroup) };
  if (district) filter.district = district;

  const [items, total, districts] = await Promise.all([
    donationRequests
      .aggregate<Row>([
        { $match: filter },
        { $set: { passed: { $lt: ['$donationDate', dhakaDate()] } } },
        { $sort: { passed: 1, donationDate: 1, donationTime: 1, _id: 1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ])
      .toArray(),
    donationRequests.countDocuments(filter),
    donationRequests.distinct('district', { status: 'pending' }),
  ]);
  return { ...paged(items.map(toCard), total, page, limit), districts: districts.sort() };
}

async function listRows(scope: Filter<DonationRequest>, { page, limit, status }: z.infer<typeof listQuery>) {
  const filter = status ? { ...scope, status } : scope;
  const [items, total, groups] = await Promise.all([
    donationRequests
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    donationRequests.countDocuments(filter),
    donationRequests.aggregate<{ _id: Status; n: number }>([{ $match: scope }, { $group: { _id: '$status', n: { $sum: 1 } } }]).toArray(),
  ]);
  const counts = Object.fromEntries(STATUSES.map((key) => [key, groups.find((group) => group._id === key)?.n ?? 0]));
  const all = groups.reduce((sum, group) => sum + group.n, 0);
  return { ...paged(items.map(toRow), total, page, limit), counts: { all, ...counts } };
}

export const listMine = (user: User, query: z.infer<typeof listQuery>) =>
  listRows({ requesterId: user._id.toString() }, query);

export const listAll = (query: z.infer<typeof listQuery>) => listRows({}, query);

export const getOne = async (viewer: User, id: ObjectId) => toDetails(await find(id), viewer);

export async function create(user: User, body: z.infer<typeof createBody>) {
  const now = new Date();
  const request = {
    ...body,
    requesterId: user._id.toString(),
    requesterName: user.name,
    requesterEmail: user.email,
    status: 'pending' as const,
    donor: null,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await donationRequests.insertOne(request as unknown as Row);
  return { id: insertedId.toString() };
}

export async function update(user: User, id: ObjectId, body: z.infer<typeof updateBody>) {
  const request = await find(id);
  if (!canManage(user, request)) throw new HttpError(403, 'You can only edit your own requests');
  if (body.donationDate !== request.donationDate && body.donationDate < dhakaDate()) {
    throw new HttpError(400, 'The donation date has passed');
  }
  await donationRequests.updateOne({ _id: id }, { $set: { ...body, updatedAt: new Date() } });
  return { id: id.toString() };
}

export async function remove(user: User, id: ObjectId) {
  const request = await find(id);
  if (!canManage(user, request)) throw new HttpError(403, 'You can only delete your own requests');
  await donationRequests.deleteOne({ _id: id });
}

/**
 * Owners and admins can close a request that is in progress.
 * Volunteers can move any request to any status.
 */
export async function setStatus(user: User, id: ObjectId, status: Status) {
  const request = await find(id);
  const closing = request.status === 'inprogress' && (status === 'done' || status === 'canceled');

  if (user.role !== 'volunteer') {
    if (!canManage(user, request)) throw new HttpError(403, 'You can only update your own requests');
    if (!closing) throw new HttpError(409, 'Only a request in progress can be marked as done or canceled');
  }
  const { matchedCount } = await donationRequests.updateOne(
    { _id: id, status: request.status }, // someone else may have changed it a moment ago
    { $set: { status, updatedAt: new Date(), ...(status === 'pending' ? { donor: null } : {}) } },
  );
  if (!matchedCount) throw new HttpError(409, 'This request just changed. Refresh and try again.');
  return { id: id.toString(), status };
}

export async function donate(user: User, id: ObjectId) {
  const me = user._id.toString();
  // One atomic update, so two donors cannot take the same request.
  const { matchedCount } = await donationRequests.updateOne(
    { _id: id, status: 'pending', requesterId: { $ne: me } },
    { $set: { status: 'inprogress', donor: { id: me, name: user.name, email: user.email }, updatedAt: new Date() } },
  );
  if (!matchedCount) {
    const request = await find(id);
    if (owns(user, request)) throw new HttpError(403, 'You cannot donate to your own request');
    throw new HttpError(409, 'Another donor has already accepted this request');
  }
  return getOne(user, id);
}
