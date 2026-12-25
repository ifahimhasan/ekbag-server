import type { WithId } from 'mongodb';
import { fundings } from '../../config/db.js';
import { getStripe } from '../../lib/stripe.js';
import type { Funding, User } from '../../types.js';
import { HttpError } from '../../utils/http-error.js';
import { paged } from '../../utils/pagination.js';

const toRow = (row: WithId<Funding>) => ({
  id: row._id.toString(),
  name: row.name,
  amount: row.amount,
  createdAt: row.createdAt,
});

export async function totalFunds() {
  const [sum] = await fundings
    .aggregate<{ amount: number; count: number }>([{ $group: { _id: null, amount: { $sum: '$amount' }, count: { $sum: 1 } } }])
    .toArray();
  return { amount: sum?.amount ?? 0, count: sum?.count ?? 0 };
}

export async function listFundings(page: number, limit: number) {
  const [items, sum] = await Promise.all([
    fundings
      .find()
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    totalFunds(),
  ]);
  return { ...paged(items.map(toRow), sum.count, page, limit), totalAmount: sum.amount };
}

export async function createIntent(user: User, amount: number) {
  const intent = await getStripe().paymentIntents.create({
    amount: amount * 100, // Stripe counts in poisha
    currency: 'bdt',
    allowed_payment_method_types: ['card'],
    description: 'Contribution to Ekbag',
    metadata: { userId: user._id.toString() },
  });
  return { clientSecret: intent.client_secret };
}

/** Saves a payment only after Stripe itself says it succeeded. Safe to call twice. */
export async function confirmPayment(user: User, paymentIntentId: string) {
  const intent = await getStripe().paymentIntents.retrieve(paymentIntentId);
  if (intent.metadata.userId !== user._id.toString()) throw new HttpError(403, 'This payment belongs to someone else');
  if (intent.status !== 'succeeded') throw new HttpError(402, 'The payment did not go through');

  await fundings.updateOne(
    { paymentIntentId },
    {
      $setOnInsert: {
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        amount: intent.amount_received / 100,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
  return { totalAmount: (await totalFunds()).amount };
}
