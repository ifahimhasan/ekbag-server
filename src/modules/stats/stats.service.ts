import { donationRequests, users } from '../../config/db.js';
import { STATUSES, type Status } from '../../types.js';
import { dhakaDate } from '../../utils/date.js';
import { totalFunds } from '../fundings/fundings.service.js';
import { toBuckets } from './buckets.js';

export async function overview() {
  const today = dhakaDate();
  const yearAgo = new Date(Date.now() - 400 * 86_400_000);

  const [donors, funds, groups, days] = await Promise.all([
    users.countDocuments({ role: 'donor' }),
    totalFunds(),
    donationRequests.aggregate<{ _id: Status; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]).toArray(),
    donationRequests
      .aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: { $gte: yearAgo } } },
        {
          $group: {
            _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Dhaka' } },
            n: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  return {
    donors,
    totalFunding: funds.amount,
    requests: groups.reduce((sum, group) => sum + group.n, 0),
    byStatus: Object.fromEntries(STATUSES.map((key) => [key, groups.find((group) => group._id === key)?.n ?? 0])),
    chart: toBuckets(new Map(days.map((day) => [day._id, day.n])), today),
  };
}
